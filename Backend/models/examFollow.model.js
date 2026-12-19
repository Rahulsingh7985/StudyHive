import mongoose from "mongoose";

export const STAGES = ["following", "applied", "fee_paid", "admit_card_downloaded", "appeared"];

const examFollowSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    exam: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", required: true },
    stage: { type: String, enum: STAGES, default: "following" },
  },
  { timestamps: true }
);

// A user can follow an exam only once.
examFollowSchema.index({ user: 1, exam: 1 }, { unique: true });

export default mongoose.model("ExamFollow", examFollowSchema);
