import Exam from "../models/exam.model.js";
import ExamFollow from "../models/examFollow.model.js";
import Notification from "../models/notification.model.js";
import { withStatus, daysUntil } from "./examStatus.js";
import crypto from "crypto";

const DEADLINE_STEPS = [7, 3, 1, 0]; // days before the last date
const EXAM_STEPS = [1, 0]; // days before the exam

// Students who already applied do not need "apply before..." reminders.
const ALREADY_APPLIED = ["applied", "fee_paid", "admit_card_downloaded", "appeared"];
const PLANNING_TO_APPEAR = ["applied", "fee_paid", "admit_card_downloaded"];

const fmt = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const name = (exam) => exam.shortName || exam.name;

// The smallest step that has been reached, e.g. 5 days left -> step 7; 2 days left -> step 3.
const stepFor = (steps, days) => {
  const reached = steps.filter((s) => days <= s);
  return reached.length ? Math.min(...reached) : null;
};

// Works out which reminders are due. Pure: no database, so it is easy to test.
// follows: [{ user, stage, exam }] with exam populated (plain objects).
export const buildReminders = (follows, now = new Date()) => {
  const out = [];

  for (const f of follows) {
    const exam = f.exam;
    if (!exam) continue;
    const e = withStatus(exam, now);
    const base = { user: f.user, exam: exam._id, examSlug: exam.slug };
    const id = String(exam._id);

    // 1. Last date to apply is close
    if (e.status === "form_open" && e.daysLeft !== null && !ALREADY_APPLIED.includes(f.stage)) {
      const step = stepFor(DEADLINE_STEPS, e.daysLeft);
      if (step !== null) {
        const when = e.daysLeft === 0 ? "Last day to apply is today" : `${e.daysLeft} day${e.daysLeft === 1 ? "" : "s"} left to apply`;
        out.push({
          ...base,
          type: "deadline",
          key: `deadline:${id}:${step}`,
          title: `${name(exam)}: ${when}`,
          body: `The last date is ${fmt(exam.dates.lastDate)}. Apply on the official website.`,
        });
      }
    }

    // 2. Admit card is out (until the exam is over)
    if (e.status === "admit_card" && f.stage !== "appeared") {
      out.push({
        ...base,
        type: "admit_card",
        key: `admit_card:${id}`,
        title: `${name(exam)}: admit card is out`,
        body: exam.dates?.exam ? `The exam is on ${fmt(exam.dates.exam)}. Download your admit card from the official website.` : "Download your admit card from the official website.",
      });
    }

    // 3. Exam is tomorrow / today (only for people who applied)
    if (PLANNING_TO_APPEAR.includes(f.stage) && exam.dates?.exam) {
      const days = daysUntil(exam.dates.exam, now);
      if (days !== null && days >= 0) {
        const step = stepFor(EXAM_STEPS, days);
        if (step !== null) {
          out.push({
            ...base,
            type: "exam_soon",
            key: `exam_soon:${id}:${step}`,
            title: `${name(exam)}: exam ${days === 0 ? "is today" : "is tomorrow"}`,
            body: `Exam date: ${fmt(exam.dates.exam)}. Carry your admit card and a valid photo ID.`,
          });
        }
      }
    }

    // 4. Result is out (only if it came out recently, so following an old exam is not noisy)
    if (e.status === "result_declared" && exam.dates?.result) {
      const age = -daysUntil(exam.dates.result, now);
      if (age >= 0 && age <= 7) {
        out.push({
          ...base,
          type: "result",
          key: `result:${id}`,
          title: `${name(exam)}: result declared`,
          body: "Check your result on the official website.",
        });
      }
    }
  }

  return out;
};

const DATE_LABELS = {
  notification: "Notification", applicationStart: "Application start", lastDate: "Last date to apply",
  feeLastDate: "Last date to pay fee", correctionStart: "Correction opens", correctionEnd: "Correction closes",
  admitCard: "Admit card", exam: "Exam date", answerKey: "Answer key", result: "Result",
};

const iso = (v) => (v ? new Date(v).toISOString().slice(0, 10) : "");

// Compares an exam before and after an admin edit. Returns a short list of what moved.
export const diffDates = (before = {}, after = {}) => {
  const changes = [];
  for (const [key, label] of Object.entries(DATE_LABELS)) {
    const a = iso(before[key]);
    const b = iso(after[key]);
    if (a === b) continue;
    // A date appearing for the first time is news, not a change; people were told it was unknown.
    changes.push(a ? `${label}: ${fmt(a)} → ${b ? fmt(b) : "removed"}` : `${label} announced: ${fmt(b)}`);
  }
  return changes;
};

export const buildDateChangeAlerts = (exam, changes, followers) => {
  if (!changes.length) return [];
  const digest = crypto.createHash("sha1").update(JSON.stringify(exam.dates || {})).digest("hex").slice(0, 10);
  const shown = changes.slice(0, 3).join(". ");
  const more = changes.length > 3 ? ` and ${changes.length - 3} more` : "";
  return followers.map((f) => ({
    user: f.user,
    exam: exam._id,
    examSlug: exam.slug,
    type: "dates_changed",
    key: `changed:${exam._id}:${digest}`,
    title: `${name(exam)}: dates updated`,
    body: `${shown}${more}.`,
  }));
};

// Saves alerts, skipping any the person already has.
export const saveAlerts = async (docs) => {
  if (!docs.length) return 0;
  const existing = await Notification.find({
    user: { $in: [...new Set(docs.map((d) => d.user))] },
    key: { $in: [...new Set(docs.map((d) => d.key))] },
  })
    .select("user key")
    .lean();
  const have = new Set(existing.map((n) => `${n.user}|${n.key}`));
  const fresh = docs.filter((d) => !have.has(`${d.user}|${d.key}`));
  if (!fresh.length) return 0;

  try {
    await Notification.insertMany(fresh, { ordered: false });
  } catch (err) {
    // Two runs at once can race; the unique index makes the second one fail harmlessly.
    if (err.code !== 11000 && !err.writeErrors?.every?.((w) => w.code === 11000)) throw err;
  }
  return fresh.length;
};

export const runReminders = async (now = new Date()) => {
  const follows = await ExamFollow.find().populate("exam").lean();
  const active = follows.filter((f) => f.exam && f.exam.isActive);
  const created = await saveAlerts(buildReminders(active, now));
  return { checked: active.length, created };
};

export const notifyFollowersOfChange = async (before, after) => {
  const changes = diffDates(before?.dates, after?.dates);
  if (!changes.length) return 0;
  const followers = await ExamFollow.find({ exam: after._id }).select("user").lean();
  return saveAlerts(buildDateChangeAlerts(after, changes, followers));
};

export const startReminderScheduler = () => {
  if (process.env.REMINDERS_ENABLED === "false") return;
  const tick = () =>
    runReminders()
      .then((r) => r.created && console.log(`Reminders: ${r.created} new`))
      .catch((err) => console.log("Reminders failed:", err.message));
  setTimeout(tick, 15 * 1000);
  setInterval(tick, 60 * 60 * 1000); // hourly; repeats are ignored by the unique key
};

// Used by tests and the admin trigger.
export const _Exam = Exam;
