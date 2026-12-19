import express from "express";
const router = express.Router();

import {
  listExams,
  getExam,
  createExam,
  updateExam,
  deleteExam,
  getFollowed,
  followExam,
  updateStage,
  unfollowExam,
} from "../controllers/exam.controller.js";

import { protect } from "../middlewares/auth.middleware.js";
import { adminOnly } from "../middlewares/admin.middleware.js";

// GET  /api/exams                  public – list with filters
// POST /api/exams                  admin  – create
router.route("/").get(listExams).post(protect, adminOnly, createExam);

// GET /api/exams/my/followed       logged in – exams I follow (must stay above /:slug)
router.get("/my/followed", protect, getFollowed);

// POST / PATCH / DELETE /api/exams/:id/follow   logged in – follow + track progress
router
  .route("/:id/follow")
  .post(protect, followExam)
  .patch(protect, updateStage)
  .delete(protect, unfollowExam);

// GET    /api/exams/:slug          public – single exam
// PUT    /api/exams/:id            admin  – update
// DELETE /api/exams/:id            admin  – delete
router.get("/:slug", getExam);
router.route("/:id").put(protect, adminOnly, updateExam).delete(protect, adminOnly, deleteExam);

export default router;
