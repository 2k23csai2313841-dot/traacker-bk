import { Router } from "express";
import dashboardRoutes from "./dashboardRoutes.js";
import { createApplicationRoutes } from "./applicationRoutes.js";
import profileRoutes from "./profileRoutes.js";

export function createApiRoutes({ io }) {
  const router = Router();

  router.use("/applications", createApplicationRoutes(io));
  router.use(dashboardRoutes);
  router.use(profileRoutes);

  return router;
}
