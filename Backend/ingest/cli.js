// Fetch notices from the configured websites once, from the terminal.
// Usage (from /Backend):  npm run ingest            all sources
//                         npm run ingest -- ssc     one source by id
import dotenv from "dotenv";
import mongoose from "mongoose";
import { runAll } from "./runner.js";

dotenv.config();

if (!process.env.MONGODB_URL) {
  console.error("MONGODB_URL is not set. Add it to Backend/.env first.");
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URL);
const { results, sourceCheck } = await runAll({ onlySourceId: process.argv[2] });

for (const r of results) {
  console.log(`${r.sourceId.padEnd(8)} found ${String(r.found).padStart(3)}  skipped ${String(r.skipped).padStart(3)}  new ${String(r.created).padStart(3)}  ${r.error ? "ERROR: " + r.error : ""}`);
}
if (sourceCheck) console.log("Published exams checked:", sourceCheck);
await mongoose.disconnect();
