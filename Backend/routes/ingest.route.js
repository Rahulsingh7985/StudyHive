import express from "express";
const router = express.Router();

import {
  listSources,
  runIngest,
  listDrafts,
  approveDraft,
  enrichDraft,
  rejectDraft,
  dismissDrafts,
  restoreDrafts,
  listChanged,
  dismissChanged,
} from "../controllers/ingest.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { adminOnly } from "../middlewares/admin.middleware.js";

// Everything here is admin-only.
router.use(protect, adminOnly);

router.get("/sources", listSources); // configured websites + last run
router.post("/run", runIngest); // fetch now (all sources, or { sourceId })

router.get("/drafts", listDrafts); // ?status=pending|approved|rejected
router.post("/drafts/:id/enrich", enrichDraft); // read the notice and suggest form values
router.post("/drafts/:id/approve", approveDraft); // publish as an Exam
router.post("/drafts/dismiss", dismissDrafts); // clear the queue ({ mode: "not_jobs" | "all" })
router.post("/drafts/restore", restoreDrafts); // bring back bulk-dismissed job notices
router.post("/drafts/:id/reject", rejectDraft);

router.get("/changed", listChanged); // published exams whose source page changed
router.patch("/changed/:id", dismissChanged);

export default router;
