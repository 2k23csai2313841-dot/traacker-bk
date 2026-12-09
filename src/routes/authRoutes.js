import { Router } from "express";
import {
  forgotPassword,
  getCurrentUser,
  login,
  logout,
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
  router.post("/forgot-password", authLimiter, forgotPassword);
  router.post("/reset-password", authLimiter, resetPassword);

  return router;
}
