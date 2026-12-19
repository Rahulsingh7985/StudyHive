// Websites the app checks for new exam notices.
//
// Use OFFICIAL sources (the exam body's own site). Official sites are the only
// reliable source of truth for dates, and copying text from aggregator sites
// such as sarkari-result style pages can breach their terms and copy errors.
//
// Each source:
//   id            short unique key
//   name          label shown to admins
//   organization  pre-fills the review form
//   category      pre-fills the review form (see CATEGORIES in exam.model.js)
//   url           page that lists latest notices ("What's new", "Notices" ...)
//   type          "html" (default) or "rss"
//   keywords      optional RegExp to decide which links are exam notices
//
// The URLs below are the sites' main addresses. Open each one and replace it
// with the exact "latest notices" page if you find one; that gives cleaner results.

// Left out on purpose:
//   SSC   (ssc.gov.in)           loads notices with JavaScript, nothing to read; the old
//                                ssc.nic.in portal failed to connect. SSC exams still
//                                arrive through the Sarkari Result leads below.
//   SBI   (sbi.bank.in)          returned HTTP 404 to our fetcher
//   UPSC  (upsc.gov.in)          answers automated requests with HTTP 403 (blocked)
//   Army  (joinindianarmy.nic.in) answers with HTTP 503 (unavailable or blocked)
// These sites do not let our fetcher in. Add their exams by hand from the official
// notification, or add them back here if they start working for you.

export const SOURCES = [
  { id: "ibps", name: "IBPS", organization: "Institute of Banking Personnel Selection", category: "Banking", url: "https://www.ibps.in" },
  { id: "uppbpb", name: "UP Police Board", organization: "UP Police Recruitment & Promotion Board", category: "Police", url: "https://uppbpb.gov.in" },
  { id: "uppsc", name: "UPPSC", organization: "Uttar Pradesh Public Service Commission", category: "State PSC", url: "https://uppsc.up.nic.in" },
  { id: "ctet", name: "CTET", organization: "Central Board of Secondary Education", category: "Teaching", url: "https://ctet.nic.in" },

  // ── Lead source (third party) ───────────────────────────────────────────────
  // Sarkari Result is not an official site and says so itself ("verify from the
  // official notification"). We use it only to FIND new notices: title and link.
  // We never copy its articles or dates. leadOnly makes the admin paste the
  // official link before an exam can be published.
  {
    id: "sarkariresult",
    name: "Sarkari Result (leads only)",
    organization: "",
    category: "", // guessed from each title
    url: "https://sarkariresult.com.cm/",
    leadOnly: true,
    max: 120,
    keywords: /(online form|admit card|result|score\s*card|answer key|exam date|exam city|recruitment|vacanc|bharti)/i,
    // Home page also lists schemes, certificates, admissions and local anganwadi posts.
    exclude: /(yojana|scholarship|aadhar|aadhaar|pan card|voter|certificate|dakhil|admission|counsel+ing|tablet|laptop|ecce|anganwadi|rte\b|mop-?up|spot|youtube|meditation|ccc)/i,
  },
];
