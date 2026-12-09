import { Router } from "express";
import dashboardRoutes from "./dashboardRoutes.js";
import { createApplicationRoutes } from "./applicationRoutes.js";
import { createReportRoutes } from "./reportRoutes.js";
import profileRoutes from "./profileRoutes.js";

export function createApiRoutes({ io, clientUrl }) {
  const router = Router();

  router.use("/user", createReportRoutes(clientUrl));
  router.use("/applications", createApplicationRoutes(io));
  router.use(dashboardRoutes);
  router.use(profileRoutes);

  return router;
}
