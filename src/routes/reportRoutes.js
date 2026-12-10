import { Router } from "express";
import { createReportController } from "../controllers/reportController.js";

export function createReportRoutes(reportLimiter) {
  const router = Router();
  const controller = createReportController();

  router.get("/:emailId", reportLimiter, controller.sendDailyReport);

  return router;
}
