import { Router } from "express";
import { createReportController } from "../controllers/reportController.js";

export function createReportRoutes() {
  const router = Router();
  const controller = createReportController();

  router.get("/:emailId", controller.sendDailyReport);

  return router;
}
