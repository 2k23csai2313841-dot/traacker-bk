import { Router } from "express";
import { createReportController } from "../controllers/reportController.js";

export function createReportRoutes(clientUrl) {
  const router = Router();
  const controller = createReportController(clientUrl);

  router.get("/:emailId", controller.sendDailyReport);

  return router;
}
