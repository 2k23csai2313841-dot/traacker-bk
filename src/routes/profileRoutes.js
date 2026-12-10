import { Router } from "express";
import { exportApplications } from "../controllers/exportController.js";
import { updateProfile } from "../controllers/profileController.js";

const router = Router();

router.patch("/profile", updateProfile);
router.get("/export", exportApplications);

export default router;
