import crypto from "crypto";
import Exam from "../models/exam.model.js";
import IngestDraft from "../models/ingestDraft.model.js";
import IngestRun from "../models/ingestRun.model.js";
import { SOURCES } from "./sources.js";
import { fetchText } from "./fetcher.js";
import { extractFromHtml, extractFromFeed, visibleText, DEFAULT_KEYWORDS } from "./extract.js";

// "notification" = a new recruitment / online form. The other kinds are admit_card,
// answer_key and result, which are updates to exams that already exist.
const DEFAULT_KINDS = ["notification"];

const sha1 = (s) => crypto.createHash("sha1").update(s).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Node reports network problems as just "fetch failed"; the real reason is in err.cause.
const CAUSE_TEXT = {
  ENOTFOUND: "website address not found (check internet / DNS)",
  ECONNREFUSED: "connection refused",
  ECONNRESET: "connection reset by the website",
  ETIMEDOUT: "connection timed out",
  UND_ERR_CONNECT_TIMEOUT: "connection timed out",
  CERT_HAS_EXPIRED: "the website's security certificate has expired",
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: "the website's security certificate could not be verified",
  DEPTH_ZERO_SELF_SIGNED_CERT: "the website's security certificate could not be verified",
};
export const describeError = (err) => {
  if (err.name === "AbortError") return "timed out after 15 seconds";
  const cause = err.cause;
  const code = cause?.code || cause?.errors?.find((e) => e.code)?.code; // several addresses tried
  if (code) return `${err.message}: ${CAUSE_TEXT[code] || code}`;
  if (cause?.message && cause.message !== err.message) return `${err.message}: ${cause.message}`;
  return err.message;
};

let running = false;
export const isRunning = () => running;

// Reads one source and stores new notices as pending drafts.
export const runSource = async (source) => {
  const summary = { sourceId: source.id, found: 0, skipped: 0, created: 0, error: "" };
  try {
    const isFeed = source.type === "rss";
    const { text, finalUrl } = await fetchText(source.url, {
      accept: isFeed ? "application/rss+xml,application/atom+xml,application/xml,text/xml" : undefined,
    });

    let items = isFeed
      ? extractFromFeed(text)
      : extractFromHtml(text, finalUrl, {
          keywords: source.keywords || DEFAULT_KEYWORDS,
          exclude: source.exclude,
          max: source.max || 40,
        });
    // Only new jobs: skip results, admit cards and answer keys (unless a source asks for
    // them with `kinds`), and skip notices whose last date has already passed.
    const kinds = source.kinds || DEFAULT_KINDS;
    const today = new Date().toISOString().slice(0, 10);
    const fresh = items.filter(
      (i) => kinds.includes(i.kind) && !i.detectedDates.some((d) => d.field === "lastDate" && d.date < today)
    );
    summary.skipped = items.length - fresh.length;
    summary.found = fresh.length;
    items = fresh;

    for (const item of items) {
      const result = await IngestDraft.updateOne(
        { fingerprint: sha1(`${source.id}|${item.url}`) },
        {
          // $setOnInsert keeps a reviewer's decision: approved/rejected drafts are never reopened.
          $setOnInsert: {
            sourceId: source.id,
            sourceName: source.name,
            organization: source.organization,
            category: source.category || item.category,
            vacancies: item.vacancies ?? null,
            leadOnly: Boolean(source.leadOnly),
            title: item.title,
            url: item.url,
            kind: item.kind,
            context: item.context,
            detectedDates: item.detectedDates,
            status: "pending",
          },
        },
        { upsert: true }
      );
      if (result.upsertedCount) summary.created += 1;
    }
  } catch (err) {
    summary.error = describeError(err);
  }

  await IngestRun.create(summary);
  return summary;
};

// Re-reads the sourceUrl of published exams and flags the ones whose page changed,
// so an admin can re-check the dates. Works best when sourceUrl is the notice page
// itself; a busy home page will change often.
export const checkPublishedSources = async ({ limit = 60 } = {}) => {
  const exams = await Exam.find({ isActive: true, sourceUrl: { $exists: true, $ne: "" } })
    .select("sourceUrl sourceHash")
    .limit(limit);

  const byUrl = new Map();
  for (const e of exams) byUrl.set(e.sourceUrl, [...(byUrl.get(e.sourceUrl) || []), e]);

  let changed = 0;
  let failed = 0;
  for (const [url, group] of byUrl) {
    try {
      const { text } = await fetchText(url);
      const hash = sha1(visibleText(text));
      const now = new Date();
      for (const exam of group) {
        const hadHash = Boolean(exam.sourceHash);
        const differs = hadHash && exam.sourceHash !== hash;
        await Exam.updateOne(
          { _id: exam._id },
          { sourceHash: hash, sourceCheckedAt: now, ...(differs ? { sourceChangedAt: now } : {}) }
        );
        if (differs) changed += 1;
      }
    } catch {
      failed += 1;
    }
    await sleep(1000);
  }
  return { checked: byUrl.size, changed, failed };
};

// Runs every source one after another, with a pause so we never hammer a website.
export const runAll = async ({ onlySourceId, delayMs = 2000 } = {}) => {
  if (running) throw new Error("An ingestion run is already in progress");
  running = true;
  try {
    const sources = SOURCES.filter((s) => !onlySourceId || s.id === onlySourceId);
    const results = [];
    for (const source of sources) {
      results.push(await runSource(source));
      await sleep(delayMs);
    }
    const sourceCheck = onlySourceId ? null : await checkPublishedSources();
    return { results, sourceCheck };
  } finally {
    running = false;
  }
};

export const startScheduler = () => {
  if (process.env.INGEST_ENABLED !== "true") return;
  const hours = Math.max(1, Number(process.env.INGEST_INTERVAL_HOURS) || 6);
  console.log(`Ingestion scheduler on: every ${hours}h`);

  const tick = () =>
    runAll()
      .then((r) => console.log("Ingestion finished:", r.results.map((x) => `${x.sourceId}:${x.created}`).join(" ")))
      .catch((err) => console.log("Ingestion skipped:", err.message));

  setTimeout(tick, 30 * 1000); // first run shortly after start
  setInterval(tick, hours * 60 * 60 * 1000);
};
