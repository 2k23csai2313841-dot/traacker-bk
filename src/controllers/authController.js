import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import AuthSession from "../models/AuthSession.js";
import User from "../models/User.js";
import {
  authCookieName,
  authSessionLifetimeMs,
  getAuthCookieOptions,
} from "../utils/authCookie.js";
import { sendMailApi } from "../utils/mailApi.js";

async function createLoginSession(request, userId) {
  const now = new Date();
  const session = await AuthSession.create({
    user: userId,
    userAgent: String(request.get("user-agent") || "").slice(0, 512),
    lastActiveAt: now,
    expiresAt: new Date(now.getTime() + authSessionLifetimeMs),
  });
  return jwt.sign(
    { sub: String(userId), sid: String(session._id) },
    process.env.JWT_SECRET,
    { expiresIn: "30d" },
  );
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    preferences: user.preferences,
  };
}

export async function signup(request, response) {
  const name = String(request.body.name || "").trim();
  const email = String(request.body.email || "")
    .trim()
    .toLowerCase();
  const password = String(request.body.password || "");
  if (name.length < 2 || name.length > 80) {
    return response
      .status(400)
      .json({ message: "Enter your name (2–80 characters)" });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return response
      .status(400)
      .json({ message: "Enter a valid email address" });
  }
  if (password.length < 8 || password.length > 128) {
    return response
      .status(400)
      .json({ message: "Password must be 8–128 characters" });
  }
  if (await User.exists({ email })) {
    return response
      .status(409)
      .json({ message: "An account with this email already exists" });
  }
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
  });
  const token = await createLoginSession(request, user._id);
  response.cookie(
    authCookieName,
    token,
    getAuthCookieOptions(process.env.NODE_ENV === "production"),
  );
  return response.status(201).json({ user: publicUser(user) });
}

export async function login(request, response) {
  const email = String(request.body.email || "")
    .trim()
    .toLowerCase();
  const password = String(request.body.password || "");
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return response
      .status(401)
      .json({ message: "Email or password is incorrect" });
  }
  const token = await createLoginSession(request, user._id);
  response.cookie(
    authCookieName,
    token,
    getAuthCookieOptions(process.env.NODE_ENV === "production"),
  );
  return response.json({ user: publicUser(user) });
}

export async function logout(request, response) {
  const token =
    request.cookies?.[authCookieName] ||
    (request.get("authorization")?.startsWith("Bearer ")
      ? request.get("authorization").slice(7)
      : null);
  let payload;
  if (token) {
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      payload = null;
    }
  }
  const { maxAge: _maxAge, ...cookieOptions } = getAuthCookieOptions(
    process.env.NODE_ENV === "production",
  );
  response.clearCookie(authCookieName, cookieOptions);
  if (payload?.sub) {
    const selector = payload.sid
      ? { _id: payload.sid }
      : { tokenHash: createHash("sha256").update(token).digest("hex") };
    await AuthSession.updateOne(
      { ...selector, user: payload.sub, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }
  return response.status(204).end();
}

export async function listSessions(request, response) {
  const sessions = await AuthSession.find({
    user: request.userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select("userAgent createdAt lastActiveAt expiresAt")
    .sort({ lastActiveAt: -1 })
    .lean();
  return response.json({
    sessions: sessions.map((session) => ({
      id: String(session._id),
      userAgent: session.userAgent,
      createdAt: session.createdAt,
      lastActiveAt: session.lastActiveAt,
      expiresAt: session.expiresAt,
      current: String(session._id) === request.sessionId,
    })),
  });
}

export async function revokeSession(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Invalid session ID" });
  }
  const session = await AuthSession.findOneAndUpdate(
    {
      _id: request.params.id,
      user: request.userId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { revokedAt: new Date() } },
    { returnDocument: "after" },
  )
    .select("_id")
    .lean();
  if (!session) {
    return response.status(404).json({ message: "Active session not found" });
  }
  if (String(session._id) === request.sessionId) {
    const { maxAge: _maxAge, ...cookieOptions } = getAuthCookieOptions(
      process.env.NODE_ENV === "production",
    );
    response.clearCookie(authCookieName, cookieOptions);
  }
  return response.status(204).end();
}

export async function getCurrentUser(request, response) {
  const user = await User.findById(request.userId).select(
    "name email preferences",
  );
  if (!user) return response.status(401).json({ message: "Account not found" });
  return response.json({ user: publicUser(user) });
}

export async function forgotPassword(request, response) {
  if (!process.env.mail_Api) {
    return response
      .status(503)
      .json({ message: "Password reset email is not configured yet." });
  }
  const email = String(request.body.email || "")
    .trim()
    .toLowerCase();
  const user = await User.findOne({ email });
  if (!user) {
    return response.json({
      message: "If the account exists, a reset link will be sent.",
    });
  }
  const token = randomBytes(32).toString("hex");
  user.resetTokenHash = createHash("sha256").update(token).digest("hex");
  user.resetTokenExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();
  const resetUrl = new URL(
    "/reset-password",
    process.env.APP_URL || process.env.CLIENT_URL || "http://localhost:5173",
  );
  resetUrl.searchParams.set("token", token);
  const mailResult = await sendMailApi({
    to: user.email,
    subject: "Reset your ApplyTrack password",
    websiteName: "ApplyTrack",
    message: `<p>We received a request to reset your ApplyTrack password.</p><p><a href="${resetUrl.toString()}">Reset your password</a></p><p>This link expires in 30 minutes. If you did not request a reset, you can ignore this email.</p>`,
  });
  if (!mailResult.success) {
    user.resetTokenHash = undefined;
    user.resetTokenExpiresAt = undefined;
    await user.save();
    return response
      .status(502)
      .json({ message: "Could not send the password reset email" });
  }
  return response.json({
    message: "If the account exists, a reset link will be sent.",
  });
}

export async function resetPassword(request, response) {
  const token = String(request.body.token || "");
  const password = String(request.body.password || "");
  if (password.length < 8 || password.length > 128) {
    return response
      .status(400)
      .json({ message: "Password must be 8–128 characters" });
  }
  const resetTokenHash = createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({
    resetTokenHash,
    resetTokenExpiresAt: { $gt: new Date() },
  }).select("+resetTokenHash +resetTokenExpiresAt");
  if (!user) {
    return response
      .status(400)
      .json({ message: "This reset link is invalid or expired" });
  }
  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetTokenHash = undefined;
  user.resetTokenExpiresAt = undefined;
  await user.save();
  return response.json({ message: "Password updated. You can now sign in." });
}
