// Shared helpers for the Job Alerts feature.

export const CATEGORIES = ["SSC", "Banking", "Railway", "Defence", "UPSC", "State PSC", "Police", "Teaching", "Other"];

export const QUALIFICATIONS = [
  { value: "10th", label: "10th pass" },
  { value: "12th", label: "12th pass" },
  { value: "diploma", label: "Diploma / ITI" },
  { value: "graduate", label: "Graduate" },
  { value: "postgraduate", label: "Post graduate" },
];

export const RESERVATIONS = [
  { value: "general", label: "General" },
  { value: "obc", label: "OBC" },
  { value: "ews", label: "EWS" },
  { value: "sc", label: "SC" },
  { value: "st", label: "ST" },
  { value: "pwd", label: "PwD" },
];

export const STATUS_META = {
  upcoming: { label: "Upcoming", cls: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  form_open: { label: "Form open", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  form_closed: { label: "Form closed", cls: "bg-slate-500/15 text-slate-300 border-slate-500/30" },
  admit_card: { label: "Admit card out", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  exam_over: { label: "Awaiting result", cls: "bg-slate-500/15 text-slate-300 border-slate-500/30" },
  result_declared: { label: "Result declared", cls: "bg-purple-500/15 text-purple-300 border-purple-500/30" },
};

export const STAGES = [
  { value: "following", label: "Following" },
  { value: "applied", label: "Applied" },
  { value: "fee_paid", label: "Fee paid" },
  { value: "admit_card_downloaded", label: "Admit card downloaded" },
  { value: "appeared", label: "Appeared" },
];

export const REASON_TEXT = {
  qualification: "Qualification is below the minimum",
  age_min: "Below the minimum age",
  age_max: "Above the maximum age",
};

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC", // dates are stored as date-only values
      })
    : null;

export const formatINR = (n) => (n === 0 ? "Free" : `₹${Number(n).toLocaleString("en-IN")}`);

export const feeText = (fee = {}) => {
  const { general = 0, reserved = 0 } = fee;
  if (general === 0 && reserved === 0) return "Free";
  if (general === reserved) return formatINR(general);
  return `${formatINR(general)} general, ${formatINR(reserved)} others`;
};

export const daysLeftText = (daysLeft) => {
  if (daysLeft === null || daysLeft === undefined) return null;
  if (daysLeft === 0) return "Last day today";
  if (daysLeft === 1) return "1 day left";
  return `${daysLeft} days left`;
};

export const urgencyClass = (daysLeft) => {
  if (daysLeft === null || daysLeft === undefined) return "text-slate-400";
  if (daysLeft <= 3) return "text-red-400";
  if (daysLeft <= 7) return "text-amber-300";
  return "text-emerald-300";
};

// Milestones shown on the exam page, in the order students need them.
export const TIMELINE = [
  { key: "notification", label: "Notification released" },
  { key: "applicationStart", label: "Application starts" },
  { key: "lastDate", label: "Last date to apply" },
  { key: "feeLastDate", label: "Last date to pay fee" },
  { key: "correctionStart", label: "Correction window opens" },
  { key: "correctionEnd", label: "Correction window closes" },
  { key: "admitCard", label: "Admit card" },
  { key: "exam", label: "Exam date" },
  { key: "answerKey", label: "Answer key" },
  { key: "result", label: "Result" },
];

// Builds a .ics file so students can drop the dates into any calendar app.
export const buildIcs = (exam) => {
  const stamp = (d) => new Date(d).toISOString().slice(0, 10).replace(/-/g, "");
  const nextDay = (d) => {
    const n = new Date(d);
    n.setUTCDate(n.getUTCDate() + 1);
    return stamp(n);
  };
  const esc = (s) => String(s).replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");

  const events = TIMELINE.filter(({ key }) => exam.dates?.[key]).map(({ key, label }) => {
    const d = exam.dates[key];
    return [
      "BEGIN:VEVENT",
      `UID:${exam.slug}-${key}@studyhive`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${stamp(d)}`,
      `DTEND;VALUE=DATE:${nextDay(d)}`,
      `SUMMARY:${esc(`${exam.shortName || exam.name}: ${label}`)}`,
      `DESCRIPTION:${esc(`Confirm on the official website${exam.links?.officialWebsite ? `: ${exam.links.officialWebsite}` : ""}`)}`,
      "END:VEVENT",
    ].join("\r\n");
  });

  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//StudyHive//Job Alerts//EN", ...events, "END:VCALENDAR"].join("\r\n");
};

export const downloadIcs = (exam) => {
  const blob = new Blob([buildIcs(exam)], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${exam.slug}-dates.ics`;
  a.click();
  URL.revokeObjectURL(url);
};

const PROFILE_KEY = "studyhive_eligibility_profile";

export const loadProfile = () => {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY)) || { qualification: "", dob: "", reservation: "general" };
  } catch {
    return { qualification: "", dob: "", reservation: "general" };
  }
};

export const saveProfile = (profile) => {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage can be blocked (private mode); the profile just won't persist.
  }
};
