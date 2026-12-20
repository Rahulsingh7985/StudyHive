import mongoose from "mongoose";
import Exam, { CATEGORIES, QUALIFICATIONS } from "../models/exam.model.js";
import ExamFollow, { STAGES } from "../models/examFollow.model.js";
import { withStatus, compareByUrgency } from "../utils/examStatus.js";
import { checkEligibility } from "../utils/eligibility.js";
import { slugify } from "../utils/slugify.js";
import { notifyFollowersOfChange } from "../utils/reminders.js";


const handleError = (res, error, message) => {
  if (error.name === "ValidationError") {
    const messages = Object.values(error.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: messages.join(", ") });
  }
  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: "An exam with this slug already exists" });
  }
  return res.status(500).json({ success: false, message, error: error.message });
};

// ─── LIST EXAMS (public) ──────────────────────────────────────────────────────
// Query: category, status, search, sort (urgency|latest), page, limit,
//        eligibleOnly=true with qualification, dob (YYYY-MM-DD), reservation
//        (the profile can also be sent without eligibleOnly to get a per-exam flag)
const listExams = async (req, res) => {
  try {
    const {
      category = "",
      status = "",
      search = "",
      sort = "urgency",
      page = 1,
      limit = 12,
      eligibleOnly = "false",
      qualification = "",
      dob = "",
      reservation = "",
    } = req.query;

    const query = { isActive: true };
    if (CATEGORIES.includes(category)) query.category = category;

    if (search.trim()) {
      const safe = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = [
        { name: { $regex: safe, $options: "i" } },
        { shortName: { $regex: safe, $options: "i" } },
        { organization: { $regex: safe, $options: "i" } },
        { postName: { $regex: safe, $options: "i" } },
      ];
    }

    const now = new Date();
    const hasProfile = Boolean(qualification || dob);
    const profile = { qualification, dob, category: reservation };

    let exams = (await Exam.find(query).lean()).map((e) => {
      const item = withStatus(e, now);
      if (hasProfile) item.eligibility = checkEligibility(e, profile);
      return item;
    });

    if (eligibleOnly === "true" && hasProfile) {
      exams = exams.filter((e) => e.eligibility.eligible);
    }

    // Counts are computed before the status filter so the summary chips stay stable.
    const stats = {
      total: exams.length,
      formOpen: exams.filter((e) => e.status === "form_open").length,
      closingSoon: exams.filter((e) => e.closingSoon).length,
      admitCard: exams.filter((e) => e.status === "admit_card").length,
      resultDeclared: exams.filter((e) => e.status === "result_declared").length,
    };

    if (status === "closing_soon") exams = exams.filter((e) => e.closingSoon);
    else if (status) exams = exams.filter((e) => e.status === status);

    if (sort === "latest") {
      exams.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    } else {
      exams.sort(compareByUrgency);
    }

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;
    const paged = exams.slice(skip, skip + limitNum);

    res.status(200).json({
      success: true,
      data: paged,
      stats,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(exams.length / limitNum),
        totalExams: exams.length,
        hasNextPage: skip + paged.length < exams.length,
      },
    });
  } catch (error) {
    handleError(res, error, "Failed to fetch exams");
  }
};

// ─── GET ONE EXAM (public) ────────────────────────────────────────────────────
const getExam = async (req, res) => {
  try {
    const exam = await Exam.findOne({ slug: req.params.slug.toLowerCase(), isActive: true }).lean();
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found" });
    }
    res.status(200).json({ success: true, data: withStatus(exam) });
  } catch (error) {
    handleError(res, error, "Failed to fetch exam");
  }
};

// ─── ADMIN: CREATE / UPDATE / DELETE ──────────────────────────────────────────
const createExam = async (req, res) => {
  try {
    const body = { ...req.body };
    if (!body.name?.trim()) {
      return res.status(400).json({ success: false, message: "Exam name is required" });
    }
    if (!QUALIFICATIONS.includes(body.minQualification)) {
      return res.status(400).json({ success: false, message: "Invalid minimum qualification" });
    }
    body.slug = slugify(body.slug || body.shortName || body.name);

    const exam = await Exam.create(body);
    res.status(201).json({ success: true, message: "Exam created", data: withStatus(exam) });
  } catch (error) {
    handleError(res, error, "Failed to create exam");
  }
};

const updateExam = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid exam id" });
    }
    const body = { ...req.body };
    delete body._id;
    if (body.slug) body.slug = slugify(body.slug);

    const before = await Exam.findById(req.params.id).select("dates").lean();
    const exam = await Exam.findByIdAndUpdate(req.params.id, body, {
      new: true,
      runValidators: true,
    });
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found" });
    }
    // People following this exam are told when its dates move. A failure here must not
    // undo the edit, so it is only logged.
    notifyFollowersOfChange(before, exam.toObject()).catch((err) => console.log("Date alert failed:", err.message));
    res.status(200).json({ success: true, message: "Exam updated", data: withStatus(exam) });
  } catch (error) {
    handleError(res, error, "Failed to update exam");
  }
};

const deleteExam = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid exam id" });
    }
    const exam = await Exam.findByIdAndDelete(req.params.id);
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found" });
    }
    await ExamFollow.deleteMany({ exam: exam._id });
    res.status(200).json({ success: true, message: "Exam deleted" });
  } catch (error) {
    handleError(res, error, "Failed to delete exam");
  }
};

// ─── FOLLOW / TRACK (logged-in users) ─────────────────────────────────────────
const getFollowed = async (req, res) => {
  try {
    const follows = await ExamFollow.find({ user: req.user.id })
      .populate("exam")
      .sort({ createdAt: -1 })
      .lean();

    const now = new Date();
    const data = follows
      .filter((f) => f.exam && f.exam.isActive)
      .map((f) => ({ _id: f._id, stage: f.stage, followedAt: f.createdAt, exam: withStatus(f.exam, now) }))
      .sort((a, b) => compareByUrgency(a.exam, b.exam));

    res.status(200).json({ success: true, data });
  } catch (error) {
    handleError(res, error, "Failed to fetch followed exams");
  }
};

const followExam = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid exam id" });
    }
    const exam = await Exam.findOne({ _id: req.params.id, isActive: true });
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found" });
    }

    // Following twice is harmless: return the existing record.
    const follow = await ExamFollow.findOneAndUpdate(
      { user: req.user.id, exam: exam._id },
      { $setOnInsert: { stage: "following" } },
      { new: true, upsert: true }
    );
    res.status(201).json({ success: true, message: "Exam followed", data: follow });
  } catch (error) {
    handleError(res, error, "Failed to follow exam");
  }
};

const updateStage = async (req, res) => {
  try {
    const { stage } = req.body;
    if (!STAGES.includes(stage)) {
      return res.status(400).json({ success: false, message: "Invalid stage" });
    }
    const follow = await ExamFollow.findOneAndUpdate(
      { user: req.user.id, exam: req.params.id },
      { stage },
      { new: true }
    );
    if (!follow) {
      return res.status(404).json({ success: false, message: "You are not following this exam" });
    }
    res.status(200).json({ success: true, message: "Progress updated", data: follow });
  } catch (error) {
    handleError(res, error, "Failed to update progress");
  }
};

const unfollowExam = async (req, res) => {
  try {
    await ExamFollow.findOneAndDelete({ user: req.user.id, exam: req.params.id });
    res.status(200).json({ success: true, message: "Exam unfollowed" });
  } catch (error) {
    handleError(res, error, "Failed to unfollow exam");
  }
};

export {
  listExams,
  getExam,
  createExam,
  updateExam,
  deleteExam,
  getFollowed,
  followExam,
  updateStage,
  unfollowExam,
};
