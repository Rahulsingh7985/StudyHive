import * as cheerio from "cheerio";
import { detectDates } from "./dates.js";

// Words that suggest a link is about a recruitment or exam event.
export const DEFAULT_KEYWORDS =
  /(recruitment|notification|vacanc|advertis|examination|exam\b|admit\s*card|hall\s*ticket|result|answer\s*key|apply\s*online|online\s*application|notice)/i;

// Words that suggest a link is navigation or noise, not an exam notice.
const NOISE = /(privacy|disclaimer|sitemap|contact\s*us|feedback|screen\s*reader|accessibility|login|sign\s*in|faq|about\s*us|tender)/i;

const clean = (s) => String(s).replace(/\s+/g, " ").trim();

const guessKind = (text) => {
  if (/admit\s*card|hall\s*ticket|call\s*letter/i.test(text)) return "admit_card";
  if (/answer\s*key/i.test(text)) return "answer_key";
  if (/result|merit\s*list/i.test(text)) return "result";
  return "notification";
};

// Looks at every link on the page, keeps ones that look like exam notices,
// and reads dates from the text around each link. Works without knowing the
// site's HTML structure, which is why results always go to human review.
export const extractFromHtml = (html, baseUrl, { keywords = DEFAULT_KEYWORDS, max = 40, now = new Date() } = {}) => {
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();

  const seen = new Set();
  const items = [];

  $("a[href]").each((_, el) => {
    const a = $(el);
    const title = clean(a.text());
    if (title.length < 12 || title.length > 250) return;
    if (!keywords.test(title) || NOISE.test(title)) return;

    const href = a.attr("href");
    if (!href || /^(javascript:|mailto:|tel:|#)/i.test(href)) return;

    let url;
    try {
      url = new URL(href, baseUrl).toString();
    } catch {
      return;
    }
    if (seen.has(url)) return;
    seen.add(url);

    // Surrounding text: the closest list item / row / paragraph.
    const container = a.closest("li, tr, p, .item, .news, article, div");
    const context = clean(container.text()).slice(0, 400);

    items.push({
      title,
      url,
      kind: guessKind(title),
      context,
      detectedDates: detectDates(`${title}. ${context}`, now),
    });
  });

  return items.slice(0, max);
};

// RSS / Atom feeds, for sites that publish one.
export const extractFromFeed = (xml, { max = 40, now = new Date() } = {}) => {
  const $ = cheerio.load(xml, { xmlMode: true });
  const items = [];

  $("item, entry").each((_, el) => {
    const node = $(el);
    const title = clean(node.find("title").first().text());
    const link = node.find("link").first();
    const url = clean(link.attr("href") || link.text());
    const description = clean(cheerio.load(node.find("description, summary, content").first().text()).text());
    if (!title || !url) return;

    items.push({
      title,
      url,
      kind: guessKind(title),
      context: description.slice(0, 400),
      detectedDates: detectDates(`${title}. ${description}`, now),
    });
  });

  return items.slice(0, max);
};

// Visible text of a page with scripts removed. Used to notice when a page changes.
export const visibleText = (html) => {
  const $ = cheerio.load(html);
  $("script, style, noscript, iframe").remove();
  return clean($("body").text() || $.root().text());
};
