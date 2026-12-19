// Polite page fetcher used by the ingestion pipeline.
// - identifies itself with a User-Agent
// - respects robots.txt
// - times out, limits response size, refuses private/internal addresses

const USER_AGENT = () => process.env.INGEST_USER_AGENT || "StudyHiveBot/1.0 (exam dates aggregator)";
const TIMEOUT_MS = 15000;
const MAX_BYTES = 3 * 1024 * 1024;

const PRIVATE_HOST =
  /^(localhost|0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$|\[?f[cd][0-9a-f]{2}:)/i;

export const assertPublicUrl = (value) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid URL: ${value}`);
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http(s) URLs are allowed");
  // Tests run against a local server and set this flag.
  if (process.env.INGEST_ALLOW_PRIVATE !== "true" && PRIVATE_HOST.test(url.hostname)) {
    throw new Error("Refusing to fetch a private or internal address");
  }
  return url;
};

const request = async (url, accept) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT(), Accept: accept },
      signal: controller.signal,
      redirect: "follow",
    });
    assertPublicUrl(res.url); // a redirect must not lead somewhere internal
    return res;
  } finally {
    clearTimeout(timer);
  }
};

// Minimal robots.txt check: honours "Disallow" for our agent or "*".
const robotsCache = new Map();

const loadRobots = async (origin) => {
  if (robotsCache.has(origin)) return robotsCache.get(origin);
  let rules = [];
  try {
    const res = await request(`${origin}/robots.txt`, "text/plain");
    if (res.ok) {
      const lines = (await res.text()).split(/\r?\n/);
      let applies = false;
      let sawRule = false;
      for (const raw of lines) {
        const line = raw.split("#")[0].trim();
        const [k, ...rest] = line.split(":");
        const key = k.toLowerCase();
        const val = rest.join(":").trim();
        if (key === "user-agent") {
          if (sawRule) applies = false; // new group starts
          sawRule = false;
          const agent = val.toLowerCase();
          if (agent === "*" || USER_AGENT().toLowerCase().includes(agent)) applies = true;
        } else if (key === "disallow") {
          sawRule = true;
          if (applies && val) rules.push(val);
        }
      }
    }
  } catch {
    rules = []; // robots.txt unreachable: treat as no restrictions
  }
  robotsCache.set(origin, rules);
  return rules;
};

// robots.txt patterns: "*" matches anything, a trailing "$" anchors the end.
const ruleToRegex = (rule) => {
  const anchored = rule.endsWith("$");
  const body = (anchored ? rule.slice(0, -1) : rule)
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
};

export const isAllowedByRobots = async (value) => {
  const url = assertPublicUrl(value);
  const rules = await loadRobots(url.origin);
  const path = url.pathname + url.search;
  return !rules.some((rule) => ruleToRegex(rule).test(path));
};

export const clearRobotsCache = () => robotsCache.clear();

// Shared by fetchText and fetchBuffer: safety checks, robots.txt, one retry.
const guardedRequest = async (value, accept) => {
  assertPublicUrl(value);
  if (!(await isAllowedByRobots(value))) {
    throw new Error("Blocked by robots.txt");
  }
  let res;
  try {
    res = await request(value, accept);
  } catch (err) {
    // A dropped connection or timeout is often a one-off. Try once more.
    if (err.name === "TypeError" || err.name === "AbortError") {
      await new Promise((r) => setTimeout(r, 1500));
      res = await request(value, accept);
    } else {
      throw err;
    }
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
};

export const fetchText = async (value, { accept = "text/html,application/xhtml+xml,application/xml" } = {}) => {
  const res = await guardedRequest(value, accept);
  const text = await res.text();
  if (Buffer.byteLength(text) > MAX_BYTES) throw new Error("Page is too large");
  return { text, finalUrl: res.url, contentType: res.headers.get("content-type") || "" };
};

// For PDFs. Up to 8 MB.
export const fetchBuffer = async (value, { accept = "application/pdf,*/*" } = {}) => {
  const res = await guardedRequest(value, accept);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > 8 * 1024 * 1024) throw new Error("File is too large");
  return { buffer, finalUrl: res.url, contentType: res.headers.get("content-type") || "" };
};
