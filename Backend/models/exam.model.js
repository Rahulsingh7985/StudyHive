import mongoose from "mongoose";

export const CATEGORIES = [
  "SSC",
  "Banking",
  "Railway",
  "Defence",
  "UPSC",
  "State PSC",
  "Police",
  "Teaching",
  "Other",
];

// Ordered lowest → highest. Used for eligibility checks.
export const QUALIFICATIONS = ["10th", "12th", "diploma", "graduate", "postgraduate"];

const examSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Exam name is required"], trim: true, maxlength: 200 },
    shortName: { type: String, trim: true, maxlength: 60 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    organization: { type: String, required: [true, "Conducting body is required"], trim: true },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    postName: { type: String, trim: true },
    vacancies: { type: Number, default: 0, min: 0 },

    // Eligibility
    minQualification: { type: String, enum: QUALIFICATIONS, required: true },
    qualificationNote: { type: String, trim: true },
    ageMin: { type: Number, default: 18 },
    ageMax: { type: Number, required: true },
    ageRelaxation: {
      obc: { type: Number, default: 3 },
      scst: { type: Number, default: 5 },
      ews: { type: Number, default: 0 },
      pwd: { type: Number, default: 10 },
    },
    // Date on which age is calculated. Falls back to the last date to apply.
    ageCutoffDate: { type: Date },

    fee: {
      general: { type: Number, default: 0 },
      reserved: { type: Number, default: 0 }, // SC / ST / PwD / women, as per notification
      note: { type: String, trim: true },
    },
    salary: { type: String, trim: true },

    // Timeline. Store as date-only values (UTC midnight), e.g. new Date("2026-12-25").
    dates: {
      notification: Date,
      applicationStart: Date,
      lastDate: Date,
      feeLastDate: Date,
      correctionStart: Date,
      correctionEnd: Date,
      admitCard: Date,
      exam: Date,
      answerKey: Date,
      result: Date,
    },

    links: {
      officialWebsite: { type: String, trim: true },
      notificationPdf: { type: String, trim: true },
      apply: { type: String, trim: true },
      admitCard: { type: String, trim: true },
      result: { type: String, trim: true },
    },

    // Trust signals. lastVerifiedAt stays empty until a person checks the official source.
    sourceUrl: { type: String, trim: true },
    lastVerifiedAt: { type: Date, default: null },
    // Change detection for sourceUrl (see ingest/runner.js). sourceChangedAt is
    // set when the page text differs from last time, and cleared once reviewed.
    sourceHash: { type: String, default: "" },
    sourceCheckedAt: { type: Date, default: null },
    sourceChangedAt: { type: Date, default: null },

    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

examSchema.index({ category: 1, "dates.lastDate": 1 });

export default mongoose.model("Exam", examSchema);
