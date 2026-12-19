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

// Order matters only as a tie-break: when two labels match equally well, the
// earlier one wins. Specific labels come first, so "Fee Payment Last Date" is read
// as a fee deadline and not as the application's last date.
const LABELS = [
  // Things we recognise only to ignore them.
  ["ignore", /(?:fee\s+)?(?:adjust|reconcil)\w*(?:\s+(?:last\s+)?date|\s+till)?/i],
  // The date age is counted on, e.g. "Age limit as on 01/07/2026".
  ["ageCutoffDate", /age[^.:]{0,40}(?:as\s+on|as\s+of|on)\s*[:\-]?\s*$/i],
  ["feeLastDate", /(?:fee[^.:]{0,25}(?:last\s+date|payment\s+date|deadline|till|upto)|(?:last\s+date|deadline)[^.:]{0,25}\bfee|fee\s+payment|pay\s+(?:the\s+)?(?:exam\s+)?fee(?:\s+(?:last\s+date|deadline))?)/i],
  ["correctionStart", /(?:correction|edit(?:ing)?)(?:\s*\/\s*edit)?(?:\s+(?:window|date|period))?/i],
  ["lastDate", /(?:last\s+date|closing\s+date|apply\s+(?:till|by|before|upto|up\s+to)|submission\s+(?:till|upto)|on\s+or\s+before|deadline)/i],
  ["applicationStart", /(?:start(?:s|ing)?(?:\s+date|\s+of)?|commenc\w*|begin\w*|opening\s+date|apply\s+from|application\s+from|registration\s+(?:start|begin|from))/i],
  ["admitCard", /(?:admit\s+card|hall\s+ticket|call\s+letter)/i],
  ["answerKey", /(?:answer\s+key)/i],
  ["result", /(?:result|merit\s+list|final\s+list)/i],
  ["exam", /(?:exam(?:ination)?\s+date|date\s+of\s+exam(?:ination)?|exam\s+on|\bcbt\b|\btier\b|prelim\w*|will\s+be\s+held|test\s+date)/i],
  ["notification", /(?:notification|advertisement|notice|published|released|dated)/i],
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
  let best = { field: "unknown", end: -1, len: 0 };
  for (const [field, re] of LABELS) {
    const matches = [...before.matchAll(new RegExp(re.source, "gi"))];
    const last = matches[matches.length - 1];
    if (!last) continue;
    const end = last.index + last[0].length;
    const len = last[0].length;
    if (end > best.end || (end === best.end && len > best.len)) best = { field, end, len };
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
    if (prev && field === "unknown" && (prev.field === "applicationStart" || prev.field === "correctionStart")) {
      const between = clean.slice(found[i - 1].end, f.index);
      if (/^\s*(to|till|until|-|–|—)\s*$/i.test(between)) {
        field = prev.field === "applicationStart" ? "lastDate" : "correctionEnd";
      }
    }
    if (field === "ignore") continue;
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
