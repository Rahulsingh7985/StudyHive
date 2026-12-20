import express from "express";
const router = express.Router();

import { listNotifications, markRead, markAllRead, runNow } from "../controllers/notification.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { adminOnly } from "../middlewares/admin.middleware.js";

router.get("/", protect, listNotifications);
router.post("/read-all", protect, markAllRead);
router.post("/run", protect, adminOnly, runNow); // admin: check reminders now
router.patch("/:id/read", protect, markRead);

export default router;
