import { Router } from "express";
import { createApplicationController } from "../controllers/applicationController.js";

export function createApplicationRoutes(io) {
  const router = Router();
  const controller = createApplicationController(io);

  router.get("/", controller.list);
  router.post("/", controller.create);
  router.get("/:id", controller.get);
  router.patch("/:id", controller.update);
  router.patch("/:id/status", controller.updateStatus);
  router.delete("/:id", controller.remove);

  return router;
}
