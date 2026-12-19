import mongoose from "mongoose";
import Exam from "../models/exam.model.js";
import IngestDraft from "../models/ingestDraft.model.js";
import IngestRun from "../models/ingestRun.model.js";
import { SOURCES } from "../ingest/sources.js";
import { runAll, isRunning, describeError } from "../ingest/runner.js";
import { enrichFromUrl } from "../ingest/enrich.js";
import { slugify } from "../utils/slugify.js";

const fail = (res, error, message) => {
  if (error.name === "ValidationError") {
    return res.status(400).json({ success: false, message: Object.values(error.errors).map((e) => e.message).join(", ") });
  }
  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: "An exam with this slug already exists. Change the short name or slug." });
  }
  return res.status(500).json({ success: false, message, error: error.message });
};

// ─── SOURCES + STATUS ─────────────────────────────────────────────────────────
const listSources = async (req, res) => {
  try {
    const pending = await IngestDraft.aggregate([
      { $match: { status: "pending" } },
      { $group: { _id: "$sourceId", count: { $sum: 1 } } },
    ]);
    const pendingBy = Object.fromEntries(pending.map((p) => [p._id, p.count]));

    const data = await Promise.all(
      SOURCES.map(async (s) => {
        const last = await IngestRun.findOne({ sourceId: s.id }).sort({ createdAt: -1 }).lean();
        return {
          id: s.id,
          name: s.name,
          url: s.url,
          pending: pendingBy[s.id] || 0,
          lastRun: last ? { at: last.createdAt, found: last.found, created: last.created, error: last.error } : null,
        };
      })
    );
    res.status(200).json({ success: true, running: isRunning(), data });
  } catch (error) {
    fail(res, error, "Failed to load sources");
  }
};

// Starts a run in the background and returns at once; the page polls /sources.
const runIngest = async (req, res) => {
  const { sourceId } = req.body || {};
  if (sourceId && !SOURCES.some((s) => s.id === sourceId)) {
    return res.status(400).json({ success: false, message: "Unknown source" });
  }
  if (isRunning()) {
    return res.status(409).json({ success: false, message: "A run is already in progress" });
  }
  runAll({ onlySourceId: sourceId }).catch((err) => console.log("Ingestion failed:", err.message));
  res.status(202).json({ success: true, message: "Fetching started" });
};

// ─── DRAFTS ───────────────────────────────────────────────────────────────────
const listDrafts = async (req, res) => {
  try {
    const { status = "pending", sourceId = "", page = 1, limit = 30 } = req.query;
    const query = { status };
    if (sourceId) query.sourceId = sourceId;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));

    const [data, total] = await Promise.all([
      IngestDraft.find(query).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
      IngestDraft.countDocuments(query),
    ]);
    res.status(200).json({ success: true, data, total });
  } catch (error) {
    fail(res, error, "Failed to load drafts");
  }
};

const EXAM_FIELDS = [
  "name", "shortName", "slug", "organization", "category", "postName", "vacancies",
  "minQualification", "qualificationNote", "ageMin", "ageMax", "ageRelaxation",
  "ageCutoffDate", "fee", "salary", "dates", "links", "sourceUrl",
];

// Drops empty strings so blank form fields don't become invalid dates or zeros.
const prune = (value) => {
  if (Array.isArray(value) || value === null || typeof value !== "object") return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const cleaned = prune(v);
    if (cleaned === "" || cleaned === undefined) continue;
    if (typeof cleaned === "object" && !Array.isArray(cleaned) && Object.keys(cleaned).length === 0) continue;
    out[k] = cleaned;
  }
  return out;
};

// Reads the notice page (and the official PDF it links to) and returns suggested
// form values. Cached on the draft for 12 hours; ?refresh=1 reads again.
const enrichDraft = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid draft id" });
    }
    const draft = await IngestDraft.findById(req.params.id);
    if (!draft) return res.status(404).json({ success: false, message: "Draft not found" });

    const fresh = draft.enriched?.at && Date.now() - new Date(draft.enriched.at).getTime() < 12 * 60 * 60 * 1000;
    if (fresh && req.query.refresh !== "1") {
      return res.status(200).json({ success: true, cached: true, data: draft.enriched.data });
    }

    let data;
    try {
      data = await enrichFromUrl(draft.url, { leadOnly: draft.leadOnly });
    } catch (err) {
      // The website refused, was down, or the file was unreadable. The form still works by hand.
      return res.status(502).json({ success: false, message: `Could not read this notice: ${describeError(err)}` });
    }

    draft.enriched = { at: new Date(), data };
    await draft.save();
    res.status(200).json({ success: true, cached: false, data });
  } catch (error) {
    fail(res, error, "Failed to read the notice");
  }
};

const approveDraft = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid draft id" });
    }
    const draft = await IngestDraft.findById(req.params.id);
    if (!draft) return res.status(404).json({ success: false, message: "Draft not found" });
    if (draft.status !== "pending") {
      return res.status(409).json({ success: false, message: `This draft is already ${draft.status}` });
    }

    const body = prune(Object.fromEntries(EXAM_FIELDS.filter((k) => k in (req.body || {})).map((k) => [k, req.body[k]])));
    if (!body.name) return res.status(400).json({ success: false, message: "Exam name is required" });

    body.slug = slugify(body.slug || body.shortName || body.name);

    if (draft.leadOnly) {
      // The page we found this on is a third party. Students must be sent to, and
      // dates must be checked against, the official notification.
      const draftHost = new URL(draft.url).hostname.replace(/^www\./, "");
      let sourceHost = "";
      try {
        sourceHost = new URL(body.sourceUrl || "").hostname.replace(/^www\./, "");
      } catch {
        // handled below
      }
      if (!sourceHost || sourceHost === draftHost) {
        return res.status(400).json({
          success: false,
          message: "Paste the OFFICIAL notification or website link (not the Sarkari Result page) before publishing.",
        });
      }
    } else {
      body.sourceUrl = body.sourceUrl || draft.url;
    }
    body.organization = body.organization || draft.organization || "Not specified";
    body.category = body.category || draft.category;
    // A person has looked at the source and filled the details in.
    body.lastVerifiedAt = new Date();

    const exam = await Exam.create(body);
    draft.status = "approved";
    draft.exam = exam._id;
    await draft.save();

    res.status(201).json({ success: true, message: "Exam published", data: { slug: exam.slug } });
  } catch (error) {
    fail(res, error, "Failed to publish exam");
  }
};

const rejectDraft = async (req, res) => {
  try {
    const draft = await IngestDraft.findOneAndUpdate(
      { _id: req.params.id, status: "pending" },
      { status: "rejected", dismissReason: "manual" },
      { new: true }
    );
    if (!draft) return res.status(404).json({ success: false, message: "Pending draft not found" });
    res.status(200).json({ success: true, message: "Draft rejected" });
  } catch (error) {
    fail(res, error, "Failed to reject draft");
  }
};

// Clears the review queue in one go. Dismissed drafts are remembered, so the same
// notices are not fetched again.
//   mode "not_jobs": results, admit cards and answer keys only
//   mode "all":      everything waiting for review
const dismissDrafts = async (req, res) => {
  try {
    const { mode } = req.body || {};
    if (!["not_jobs", "all"].includes(mode)) {
      return res.status(400).json({ success: false, message: "mode must be not_jobs or all" });
    }
    const filter = { status: "pending" };
    if (mode === "not_jobs") filter.kind = { $ne: "notification" };

    const result = await IngestDraft.updateMany(filter, { status: "rejected", dismissReason: "bulk" });
    res.status(200).json({ success: true, message: "Dismissed", count: result.modifiedCount });
  } catch (error) {
    fail(res, error, "Failed to dismiss drafts");
  }
};

// Puts bulk-dismissed job notices back in the review queue. Anything the admin
// rejected one by one ("Not an exam") or already published stays as it is.
const restoreDrafts = async (req, res) => {
  try {
    const result = await IngestDraft.updateMany(
      { status: "rejected", exam: null, kind: "notification", dismissReason: { $ne: "manual" } },
      { status: "pending", dismissReason: "" }
    );
    res.status(200).json({ success: true, message: "Restored", count: result.modifiedCount });
  } catch (error) {
    fail(res, error, "Failed to restore drafts");
  }
};

// ─── PUBLISHED EXAMS WHOSE SOURCE PAGE CHANGED ────────────────────────────────
const listChanged = async (req, res) => {
  try {
    const data = await Exam.find({ sourceChangedAt: { $ne: null } })
      .select("name shortName slug sourceUrl sourceChangedAt lastVerifiedAt")
      .sort({ sourceChangedAt: -1 })
      .lean();
    res.status(200).json({ success: true, data });
  } catch (error) {
    fail(res, error, "Failed to load changed sources");
  }
};

// Mark as reviewed. With { verified: true } the exam's "last verified" date is refreshed too.
const dismissChanged = async (req, res) => {
  try {
    const update = { sourceChangedAt: null };
    if (req.body?.verified) update.lastVerifiedAt = new Date();
    const exam = await Exam.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!exam) return res.status(404).json({ success: false, message: "Exam not found" });
    res.status(200).json({ success: true, message: "Marked as reviewed" });
  } catch (error) {
    fail(res, error, "Failed to update");
  }
};

export { listSources, runIngest, listDrafts, approveDraft, rejectDraft, enrichDraft, dismissDrafts, restoreDrafts, listChanged, dismissChanged };
