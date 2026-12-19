import mongoose from "mongoose";

// A notice found on an official website, waiting for a person to review.
// Nothing here is shown to students until an admin approves it as an Exam.
const ingestDraftSchema = new mongoose.Schema(
  {
    fingerprint: { type: String, required: true, unique: true }, // sha1(sourceId + url)
    sourceId: { type: String, required: true, index: true },
    sourceName: String,
    organization: String,
    category: String,
    vacancies: { type: Number, default: null },
    // true when the page is a third-party site: the draft is only a lead, and
    // publishing requires an official link (see approveDraft).
    leadOnly: { type: Boolean, default: false },

    title: { type: String, required: true },
    url: { type: String, required: true },
    kind: { type: String, enum: ["notification", "admit_card", "answer_key", "result"], default: "notification" },
    context: String,
    detectedDates: [{ field: String, date: String, raw: String, _id: false }],

    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    exam: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", default: null },
    // "manual" = admin pressed "Not an exam"; "bulk" = cleared with a Dismiss-all button.
    // Only bulk-dismissed drafts are brought back by "restore".
    // Values read from the notice page / PDF, kept so reopening the form is instant.
    enriched: { type: mongoose.Schema.Types.Mixed, default: null },
    dismissReason: { type: String, enum: ["manual", "bulk", ""], default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("IngestDraft", ingestDraftSchema);
