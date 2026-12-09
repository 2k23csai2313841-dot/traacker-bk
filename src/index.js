import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import mongoose from "mongoose";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { requireAuth } from "./middleware/auth.js";
import { createApiRoutes } from "./routes/apiRoutes.js";
import { createAuthRoutes } from "./routes/authRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import { createReportRoutes } from "./routes/reportRoutes.js";
import { createCorsOptions } from "./utils/corsOptions.js";
import { createRealtimeServer } from "./utils/realtime.js";

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(serverDirectory, "../.env") });

const isProduction = process.env.NODE_ENV === "production";
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
const port = Number(process.env.PORT || 5000);
const mongoUri =
  process.env.MONGO_URI ||
  (isProduction ? "" : "mongodb://127.0.0.1:27017/mern_workspace");

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error(
    "JWT_SECRET must be set to a random value of at least 32 characters",
  );
}
if (
  isProduction &&
  /replace-with|change-me|your-secret|example-secret/i.test(process.env.JWT_SECRET)
) {
  throw new Error(
    "Set JWT_SECRET to a real random value before production deployment",
  );
}
if (isProduction) {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required in production");
  }
  if (!process.env.CLIENT_URL || !process.env.APP_URL) {
    throw new Error("CLIENT_URL and APP_URL are required in production");
  }
  for (const [name, value] of [
    ["CLIENT_URL", process.env.CLIENT_URL],
    ["APP_URL", process.env.APP_URL],
  ]) {
    let url;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`${name} must be a valid HTTPS origin`);
    }
    if (url.protocol !== "https:" || url.origin !== value.replace(/\/$/, "")) {
      throw new Error(`${name} must be a valid HTTPS origin`);
    }
  }
  
  if (process.env.mail_Api) {
    let mailApiUrl;
    try {
      mailApiUrl = new URL(process.env.mail_Api);
    } catch {
      throw new Error("mail_Api must be a valid HTTPS URL");
    }
    if (mailApiUrl.protocol !== "https:") {
      throw new Error("mail_Api must use HTTPS in production");
    }
  }
}
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const app = express();
const httpServer = createServer(app);
const corsOptions = createCorsOptions([clientUrl, process.env.APP_URL]);
const io = createRealtimeServer(httpServer, corsOptions);

app.disable("x-powered-by");
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});
const reportLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 1,
  keyGenerator: (request) =>
    String(request.params.emailId || "").trim().toLowerCase(),
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.use("/api/health", healthRoutes);
app.use("/api/user", createReportRoutes(clientUrl, reportLimiter));
app.use("/api/auth", createAuthRoutes(authLimiter));
app.use("/api", requireAuth, createApiRoutes({ io }));

app.use("/api", (_request, response) =>
  response.status(404).json({ message: "API endpoint not found" }),
);
app.use((_request, response) =>
  response.status(404).json({ message: "Page not found" }),
);

app.use((error, _request, response, _next) => {
  if (isProduction) {
    console.error("Request failed:", error?.name || "Error");
  } else {
    console.error(error);
  }
  if (error?.type === "entity.parse.failed") {
    return response.status(400).json({ message: "Invalid JSON request body" });
  }
  if (error?.message === "Origin is not allowed by CORS") {
    return response.status(403).json({ message: "Origin is not allowed" });
  }
  if (error?.name === "ValidationError") {
    return response.status(400).json({ message: error.message });
  }
  return response
    .status(500)
    .json({ message: "Something went wrong. Please try again." });
});

async function start() {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  httpServer.listen(port, "0.0.0.0", () => {
    console.log(
      isProduction
        ? `ApplyTrack server listening on port ${port}`
        : `ApplyTrack API running at http://localhost:${port}`,
    );
  });
}

start().catch((error) => {
  console.error(
    "Unable to start server:",
    isProduction ? error.name : error.message,
  );
  process.exit(1);
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down`);

  const timeout = setTimeout(() => {
    console.error("Graceful shutdown timed out");
    process.exit(1);
  }, 10000);
  timeout.unref();

  io.close(async () => {
    try {
      await mongoose.disconnect();
      clearTimeout(timeout);
      process.exitCode = 0;
    } catch (error) {
      console.error("Database shutdown failed:", error.name);
      clearTimeout(timeout);
      process.exitCode = 1;
    }
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
