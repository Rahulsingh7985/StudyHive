import mongoose from "mongoose";

const ingestRunSchema = new mongoose.Schema(
  {
    sourceId: { type: String, required: true, index: true },
    found: { type: Number, default: 0 },
    skipped: { type: Number, default: 0 },
    created: { type: Number, default: 0 },
    error: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("IngestRun", ingestRunSchema);
