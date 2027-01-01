import { Router } from "express";
import {
  getActivity,
  getCalendar,
  getDashboard,
} from "../controllers/dashboardController.js";

const router = Router();

router.get("/dashboard", getDashboard);
router.get("/calendar", getCalendar);
router.get("/activity", getActivity);

export default router;
