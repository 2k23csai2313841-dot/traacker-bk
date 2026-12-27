import { Router } from "express";
import {
  forgotPassword,
  getCurrentUser,
  login,
  listSessions,
  logout,
  revokeSession,
  resetPassword,
  signup,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";

export function createAuthRoutes(authLimiter) {
  const router = Router();

  router.post("/signup", authLimiter, signup);
  router.post("/login", authLimiter, login);
  router.post("/logout", logout);
  router.get("/me", requireAuth, getCurrentUser);
  router.get("/sessions", requireAuth, listSessions);
  router.delete("/sessions/:id", requireAuth, revokeSession);
  router.post("/forgot-password", authLimiter, forgotPassword);
  router.post("/reset-password", authLimiter, resetPassword);

  return router;
}
