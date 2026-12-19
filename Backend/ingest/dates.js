// Finds dates in free text and guesses what each one is for, based on the
// words just before it ("last date to apply 25/12/2026"). These are
// suggestions for a human reviewer, never published automatically.

const MONTHS = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

const NUMERIC = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})\b/g; // day first, as used in India
const TEXTUAL =
  /\b(\d{1,2})(?:st|nd|rd|th)?[\s\-]+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[a-z]*\.?[\s,\-]+(\d{4})\b/gi;

const LABELS = [
  ["lastDate", /(last\s+date|closing\s+date|apply\s+(?:till|by|before|upto|up\s+to)|submission\s+(?:till|upto)|on\s+or\s+before|deadline)/i],
  ["applicationStart", /(start(?:s|ing)?\s+(?:date|of)?|commenc|begin|opening\s+date|apply\s+from|application\s+from|online\s+application\s+from)/i],
  ["admitCard", /(admit\s+card|hall\s+ticket|call\s+letter)/i],
  ["answerKey", /(answer\s+key)/i],
  ["result", /(result|merit\s+list|final\s+list)/i],
  ["exam", /(exam(?:ination)?\s+date|date\s+of\s+exam|exam\s+on|cbt|tier|prelim|will\s+be\s+held|test\s+date)/i],
  ["notification", /(notification|advertisement|notice|published|released|dated)/i],
];

const toIso = (y, m, d) => {
  const date = new Date(Date.UTC(y, m, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
};

const plausible = (iso, now) => {
  const y = Number(iso.slice(0, 4));
  return y >= now.getUTCFullYear() - 1 && y <= now.getUTCFullYear() + 2;
};

const guessField = (before) => {
  // Look at the nearest label to the left of the date; closer words win.
  let best = { field: "unknown", at: -1 };
  for (const [field, re] of LABELS) {
    const matches = [...before.matchAll(new RegExp(re.source, "gi"))];
    const last = matches[matches.length - 1];
    if (last && last.index > best.at) best = { field, at: last.index };
  }
  return best.field;
};

export const detectDates = (text, now = new Date()) => {
  const found = [];
  const clean = String(text).replace(/\s+/g, " ");

  for (const m of clean.matchAll(NUMERIC)) {
    const iso = toIso(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    if (iso) found.push({ index: m.index, end: m.index + m[0].length, raw: m[0], iso });
  }
  for (const m of clean.matchAll(TEXTUAL)) {
    const month = MONTHS[m[2].slice(0, 3).toLowerCase()];
    const iso = toIso(Number(m[3]), month, Number(m[1]));
    if (iso) found.push({ index: m.index, end: m.index + m[0].length, raw: m[0], iso });
  }

  found.sort((a, b) => a.index - b.index);

  const results = [];
  for (let i = 0; i < found.length; i++) {
    const f = found[i];
    if (!plausible(f.iso, now)) continue;
    // Only read labels between the previous date and this one, so a label
    // belongs to a single date.
    const windowStart = Math.max(i > 0 ? found[i - 1].end : 0, f.index - 60);
    let field = guessField(clean.slice(windowStart, f.index));

    // "01/12/2026 to 25/12/2026": the second date closes what the first opened.
    const prev = results[results.length - 1];
    if (prev && field === "unknown" && prev.field === "applicationStart") {
      const between = clean.slice(found[i - 1].end, f.index);
      if (/^\s*(to|till|until|-|–|—)\s*$/i.test(between)) field = "lastDate";
    }
    results.push({ field, date: f.iso, raw: f.raw });
  }

  // Keep one suggestion per field (first wins); keep unknowns for the reviewer.
  const seen = new Set();
  return results.filter((r) => {
    if (r.field === "unknown") return true;
    if (seen.has(r.field)) return false;
    seen.add(r.field);
    return true;
  });
};
