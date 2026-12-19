// Reads a notice page (or PDF) and suggests values for the "publish exam" form:
// dates, age limits, vacancies, qualification and official links.
//
// These are SUGGESTIONS. A person confirms them against the official notification.
// When a third-party page points to the official notification PDF, that PDF is read
// too and its values win, because the official document is the source of truth.

import * as cheerio from "cheerio";
import { PDFParse } from "pdf-parse";
import { fetchText, fetchBuffer } from "./fetcher.js";
import { detectDates } from "./dates.js";

const DATE_FIELDS = [
  "notification", "applicationStart", "lastDate", "feeLastDate", "correctionStart",
  "correctionEnd", "admitCard", "exam", "answerKey", "result",
];

// Hosts we accept as "official": government, education and a few exam bodies.
const OFFICIAL_HOST =
  /(\.gov\.in|\.nic\.in|\.gov|\.ac\.in|\.edu\.in|\.bank\.in|^(www\.)?(ibps|sbi|rbi|nta)\.(in|ac\.in))$/i;
// Extra official hostnames can be added in .env: INGEST_EXTRA_OFFICIAL_HOSTS=example.org,other.com
const extraHosts = () =>
  (process.env.INGEST_EXTRA_OFFICIAL_HOSTS || "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

export const isOfficialUrl = (value) => {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return OFFICIAL_HOST.test(host) || extraHosts().some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
};

const clean = (s) => String(s).replace(/\s+/g, " ").trim();

// ─── text parsers (work on any text, from a web page or a PDF) ───────────────

export const extractAge = (text) => {
  const t = clean(text);
  const out = {};

  const mins = [...t.matchAll(/min(?:imum)?\.?\s*age\s*[:\-–]?\s*(\d{2})/gi)].map((m) => Number(m[1]));

  // "Maximum Age : 22 Years (Male), 25 Years (Female)" has several numbers. Read the
  // clause up to the next heading or date and take the highest, so nobody eligible is
  // filtered out. The admin can tighten it.
  const maxes = [];
  for (const m of t.matchAll(/max(?:imum)?\.?\s*age\s*[:\-–]?/gi)) {
    const clause = t.slice(m.index + m[0].length, m.index + m[0].length + 80).split(/min(?:imum)?\s*age|total|fee|qualification|age\s+limit|\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}|•/i)[0];
    const withYears = [...clause.matchAll(/\b(\d{2})\s*(?:years?|yrs?)/gi)].map((x) => Number(x[1]));
    const nums = withYears.length ? withYears : [...clause.matchAll(/\b\d{2}\b/g)].slice(0, 1).map((x) => Number(x[0]));
    maxes.push(...nums);
  }
  if (mins.length) out.ageMin = Math.min(...mins);
  if (maxes.length) out.ageMax = Math.max(...maxes);

  // "Age limit: 18 to 27 years" / "18-27 years"
  if (out.ageMax === undefined) {
    const r = t.match(/age[^.]{0,60}?(\d{2})\s*(?:-|–|to)\s*(\d{2})\s*years?/i);
    if (r) {
      out.ageMin = Number(r[1]);
      out.ageMax = Number(r[2]);
    }
  }
  if (out.ageMin !== undefined && (out.ageMin < 14 || out.ageMin > 40)) delete out.ageMin;
  if (out.ageMax !== undefined && (out.ageMax < 15 || out.ageMax > 60)) delete out.ageMax;
  return out;
};

export const extractVacancies = (text) => {
  const t = clean(text);
  const m =
    t.match(/total\s*(?:posts?|vacanc\w*)\s*[:\-–]?\s*([\d,]{2,8})/i) ||
    t.match(/total\s*[:\-–]\s*([\d,]{2,8})\s*(?:posts?|vacanc)/i);
  const n = m ? Number(m[1].replace(/,/g, "")) : null;
  return n && n > 0 ? n : null;
};

const QUAL_PATTERNS = [
  ["postgraduate", /post[\s-]?graduat|master'?s|\bm\.?(?:sc|a|com|tech)\b/i],
  ["graduate", /graduat|bachelor|\bb\.?(?:sc|a|com|tech|ed)\b|any\s+degree|\bdegree\b/i],
  ["diploma", /diploma|\biti\b/i],
  ["12th", /12th|class\s*12|10\s*\+\s*2|intermediate|higher\s+secondary/i],
  ["10th", /10th|class\s*10|matric|high\s*school|\bssc\b\s*pass/i],
];
const QUAL_ORDER = ["10th", "12th", "diploma", "graduate", "postgraduate"];

// The LOWEST level mentioned near "qualification" / "eligibility" (it is a minimum).
export const extractQualification = (text) => {
  const t = clean(text);
  const at = t.search(/(educational\s+)?qualification|eligibility/i);
  if (at < 0) return "";
  const slice = t.slice(at, at + 450);
  const found = QUAL_PATTERNS.filter(([, re]) => re.test(slice)).map(([q]) => q);
  if (!found.length) return "";
  return found.sort((a, b) => QUAL_ORDER.indexOf(a) - QUAL_ORDER.indexOf(b))[0];
};

// The conducting body is usually the heading of an official notice:
// "UTTAR PRADESH POLICE RECRUITMENT & PROMOTION BOARD".
const BODY_WORDS = /(commission|board|selection|public service|bank|authority|department|council|corporation|agency|institute|university|ministry|directorate|academy|testing)/i;
export const extractOrganization = (rawText) => {
  const lines = String(rawText).split(/\r?\n/).map(clean).filter(Boolean).slice(0, 8);
  const line = lines.find((l) => l.length >= 10 && l.length <= 120 && BODY_WORDS.test(l) && !/advertisement|notice no|no\.\s*\d/i.test(l));
  if (!line) return "";
  // ALL CAPS headings read better in title case ("and", "of" stay lower).
  if (line === line.toUpperCase()) {
    return line.toLowerCase().replace(/\b([a-z])([a-z]*)/g, (m, a, rest) => (["of", "and", "for", "the"].includes(m) ? m : a.toUpperCase() + rest));
  }
  return line;
};

// The "Important Dates" block, which holds the dates we want; falls back to the top of the text.
const importantSlice = (text) => {
  const t = clean(text);
  const at = t.search(/important\s+dates?/i);
  return at >= 0 ? t.slice(at, at + 2500) : t.slice(0, 5000);
};

export const parseText = (text, now = new Date()) => {
  const dates = {};
  for (const d of detectDates(importantSlice(text), now)) {
    if (DATE_FIELDS.includes(d.field) && !dates[d.field]) dates[d.field] = d.date;
  }

  const cutoff = detectDates(clean(text).slice(0, 8000), now).find((d) => d.field === "ageCutoffDate");

  const out = { dates, ...extractAge(text) };
  if (cutoff) out.ageCutoffDate = cutoff.date;
  const vacancies = extractVacancies(text);
  if (vacancies) out.vacancies = vacancies;
  const qualification = extractQualification(text);
  if (qualification) out.minQualification = qualification;
  return out;
};

// ─── HTML page ───────────────────────────────────────────────────────────────

const MAIN = ".entry-content, .post-content, .article-content, article, main, #content, body";

export const parseHtml = (html, baseUrl, now = new Date()) => {
  const $ = cheerio.load(html);
  $("script, style, noscript, nav, header, footer, aside, form, iframe, .related, .sidebar, .widget").remove();

  // Minified pages have no whitespace between <li>, <td>, <p>... so the text of
  // neighbouring items would run together ("2027Last Date"). Put a space between them.
  $("br").replaceWith(" ");
  $("li, p, div, h1, h2, h3, h4, h5, h6, tr, td, th, dt, dd, span, a").each((_, el) => {
    $(el).append(" ");
  });

  const region = $(MAIN).first();
  let text = clean(region.text());
  // Stop before lists of other posts; their dates belong to other exams.
  const stop = text.search(/latest\s+posts|related\s+posts|you\s+may\s+also\s+like|\[latest_related/i);
  if (stop > 200) text = text.slice(0, stop);

  const links = {};
  region.find("a[href]").each((_, el) => {
    const a = $(el);
    const label = clean(a.text());
    let href;
    try {
      href = new URL(a.attr("href"), baseUrl).toString();
    } catch {
      return;
    }
    if (!isOfficialUrl(href)) return;
    const isPdf = /\.pdf($|\?)/i.test(href);
    if (!links.notificationPdf && (isPdf || /notification|advertis|notice/i.test(label))) links.notificationPdf = href;
    else if (!links.apply && /apply|registration|login/i.test(label)) links.apply = href;
    else if (!links.officialWebsite && /official\s+website|website/i.test(label)) links.officialWebsite = href;
  });

  return { ...parseText(text, now), links, text };
};

// ─── PDF ─────────────────────────────────────────────────────────────────────

export const parsePdfBuffer = async (buffer, now = new Date()) => {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    const parsed = parseText(result.text.slice(0, 20000), now);
    const organization = extractOrganization(result.text);
    return organization ? { ...parsed, organization } : parsed;
  } finally {
    await parser.destroy();
  }
};

// ─── put it together ─────────────────────────────────────────────────────────

const FIELDS = ["ageMin", "ageMax", "ageCutoffDate", "vacancies", "minQualification", "organization"];

// Reads one URL, whether it is a web page or a PDF.
const readUrl = async (url, now) => {
  if (/\.pdf($|\?)/i.test(url)) {
    const { buffer } = await fetchBuffer(url);
    return { kind: "pdf", parsed: await parsePdfBuffer(buffer, now), links: {} };
  }
  const page = await fetchText(url);
  if (/pdf/i.test(page.contentType)) {
    // Served as a PDF without a .pdf address: read it again as bytes.
    const { buffer } = await fetchBuffer(url);
    return { kind: "pdf", parsed: await parsePdfBuffer(buffer, now), links: {} };
  }
  const parsed = parseHtml(page.text, page.finalUrl, now);
  return { kind: "html", parsed, links: parsed.links || {} };
};

// Official values win; the third-party page only fills what the official one lacks.
const merge = (primary, fallback) => {
  const out = { dates: { ...(fallback.dates || {}), ...(primary.dates || {}) } };
  const from = { dates: {} };
  for (const k of Object.keys(out.dates)) from.dates[k] = primary.dates?.[k] ? "official" : "third_party";
  for (const f of FIELDS) {
    if (primary[f] !== undefined) {
      out[f] = primary[f];
      from[f] = "official";
    } else if (fallback[f] !== undefined) {
      out[f] = fallback[f];
      from[f] = "third_party";
    }
  }
  return { out, from };
};

// leadOnly = the URL is a third-party page. Everything it says is a hint until the
// official notification (found through its links) has been read.
export const enrichFromUrl = async (url, { leadOnly = false, now = new Date() } = {}) => {
  const notes = [];
  const first = await readUrl(url, now);

  let primary = leadOnly ? {} : first.parsed; // the official values
  const fallback = leadOnly ? first.parsed : {};
  const links = first.links;

  if (leadOnly) {
    const target = links.notificationPdf || links.officialWebsite;
    if (target) {
      try {
        const official = await readUrl(target, now);
        primary = official.parsed;
        notes.push(
          official.kind === "pdf"
            ? "Dates and details were read from the official notification PDF."
            : "Dates and details were read from the official website."
        );
      } catch (err) {
        notes.push(`Could not open the official link (${err.message}). Using the third-party page instead.`);
      }
    } else {
      notes.push("No official link was found on the page. Paste it yourself.");
    }
  } else if (first.kind === "pdf") {
    notes.push("Read from the notice PDF.");
  }

  const { out, from } = merge(primary, fallback);
  const all = [...Object.values(from.dates), ...FIELDS.map((f) => from[f])].filter(Boolean);
  const basis =
    all.length === 0
      ? "none"
      : all.every((x) => x === "official")
        ? "official"
        : all.every((x) => x === "third_party")
          ? "third_party"
          : "mixed";

  if (basis === "third_party") notes.push("These values come from a third-party page. Check them on the official notification.");
  if (basis === "mixed") notes.push("Some values come from a third-party page. Check them on the official notification.");
  if (basis === "none") notes.push("No dates or details were found on this page. Open the notice and fill them in.");

  return {
    fields: out,
    from,
    links,
    suggestedSourceUrl: leadOnly ? links.notificationPdf || links.officialWebsite || "" : url,
    basis,
    notes,
  };
};
