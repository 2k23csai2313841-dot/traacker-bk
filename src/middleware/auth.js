import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import AuthSession from "../models/AuthSession.js";

export function getToken(request) {
  const cookieToken = request.cookies?.applytrack_session;
  const header = request.get("authorization");
  return cookieToken || (header?.startsWith("Bearer ") ? header.slice(7) : null);
}

export async function requireAuth(request, response, next) {
  const token = getToken(request);
  if (!token) {
    return response.status(401).json({ message: "Sign in to continue" });
  }
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return response.status(401).json({ message: "Your session has expired" });
  }
  if (!payload.sub) {
    return response.status(401).json({ message: "Your session has expired" });
  }

  const now = new Date();
  let session;
  if (payload.sid) {
    session = await AuthSession.findOne({
      _id: payload.sid,
      user: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: now },
    })
      .select("_id lastActiveAt")
      .lean();
  } else {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    session = await AuthSession.findOneAndUpdate(
      { tokenHash },
      {
        $setOnInsert: {
          user: payload.sub,
          tokenHash,
          userAgent: String(request.get("user-agent") || "").slice(0, 512),
          lastActiveAt: now,
          expiresAt: new Date(payload.exp * 1000),
        },
      },
      { upsert: true, returnDocument: "after" },
    )
      .select("_id lastActiveAt revokedAt expiresAt user")
      .lean();
    if (
      String(session.user) !== String(payload.sub) ||
      session.revokedAt ||
      session.expiresAt <= now
    ) {
      return response.status(401).json({ message: "Your session has expired" });
    }
  }
  if (!session) {
    return response.status(401).json({ message: "Your session has expired" });
  }
  if (session.lastActiveAt.getTime() < now.getTime() - 5 * 60 * 1000) {
    await AuthSession.updateOne(
      { _id: session._id, revokedAt: null },
      { $set: { lastActiveAt: now } },
    );
  }
  request.userId = payload.sub;
  request.sessionId = String(session._id);
  return next();
}
