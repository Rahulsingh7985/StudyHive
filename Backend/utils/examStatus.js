// All exam dates are stored as date-only values at UTC midnight and
// interpreted in Indian Standard Time (UTC+5:30), so a "last date" of
// 25 Dec stays open until 23:59:59 IST on 25 Dec.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (value) => (value ? new Date(value).getTime() - IST_OFFSET_MS : null);
const endOfDay = (value) => (value ? startOfDay(value) + DAY_MS - 1 : null);

export const getExamStatus = (exam, now = new Date()) => {
  const d = exam.dates || {};
  const t = now.getTime();

  const result = startOfDay(d.result);
  if (result !== null && t >= result) return "result_declared";

  const examEnd = endOfDay(d.exam);
  if (examEnd !== null && t > examEnd) return "exam_over";

  const admit = startOfDay(d.admitCard);
  if (admit !== null && t >= admit) return "admit_card";

  const last = endOfDay(d.lastDate);
  if (last !== null && t > last) return "form_closed";

  const start = startOfDay(d.applicationStart);
  if (start !== null && t >= start) return "form_open";

  return "upcoming";
};

// Whole days left to apply. 0 means "last day is today". null if not applicable.
export const getDaysLeft = (exam, now = new Date()) => {
  const last = endOfDay(exam.dates?.lastDate);
  if (last === null) return null;
  const diff = last - now.getTime();
  if (diff < 0) return null;
  return Math.floor(diff / DAY_MS);
};

// Calendar days from today (in IST) to a date-only value. 0 = today, 1 = tomorrow,
// negative = in the past. null if the date is missing.
export const daysUntil = (value, now = new Date()) => {
  if (!value) return null;
  const todayStart = Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
  return Math.round((startOfDay(value) - todayStart) / DAY_MS);
};

export const withStatus = (exam, now = new Date()) => {
  const obj = typeof exam.toObject === "function" ? exam.toObject() : exam;
  const status = getExamStatus(obj, now);
  const daysLeft = status === "form_open" ? getDaysLeft(obj, now) : null;
  return {
    ...obj,
    status,
    daysLeft,
    closingSoon: daysLeft !== null && daysLeft <= 7,
    isVerified: Boolean(obj.lastVerifiedAt),
  };
};

// Lower rank = shown first. People mostly want things they can still act on.
const STATUS_RANK = {
  form_open: 0,
  admit_card: 1,
  upcoming: 2,
  form_closed: 3,
  exam_over: 4,
  result_declared: 5,
};

export const compareByUrgency = (a, b) => {
  if (STATUS_RANK[a.status] !== STATUS_RANK[b.status]) {
    return STATUS_RANK[a.status] - STATUS_RANK[b.status];
  }
  const aDate = new Date(a.dates?.lastDate || a.dates?.applicationStart || a.updatedAt).getTime();
  const bDate = new Date(b.dates?.lastDate || b.dates?.applicationStart || b.updatedAt).getTime();
  return a.status === "form_open" || a.status === "upcoming" ? aDate - bDate : bDate - aDate;
};
