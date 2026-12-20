import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    exam: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", required: true },
    examSlug: { type: String, required: true },
    type: { type: String, enum: ["deadline", "exam_soon", "admit_card", "result", "dates_changed"], required: true },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    // Identifies WHAT this alert is about (e.g. "deadline:<exam>:3"), so the same alert
    // is never sent twice to the same person.
    key: { type: String, required: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, key: 1 }, { unique: true });
notificationSchema.index({ user: 1, createdAt: -1 });
// Old alerts clean themselves up after 90 days.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export default mongoose.model("Notification", notificationSchema);
