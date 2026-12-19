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
//   UPSC  (upsc.gov.in)          answers automated requests with HTTP 403 (blocked)
//   Army  (joinindianarmy.nic.in) answers with HTTP 503 (unavailable or blocked)
// These sites do not let our fetcher in. Add their exams by hand from the official
// notification, or add them back here if they start working for you.

export const SOURCES = [
  // ssc.gov.in is a JavaScript app, so its notices are not in the page we download
  // (that is why it returned 0 links). The older portal below lists latest news as
  // plain HTML. If it also returns 0, remove it and add SSC exams by hand.
  { id: "ssc", name: "SSC", organization: "Staff Selection Commission", category: "SSC", url: "https://ssc.nic.in/Portal/LatestNews" },
  { id: "ibps", name: "IBPS", organization: "Institute of Banking Personnel Selection", category: "Banking", url: "https://www.ibps.in" },
  // SBI moved its careers pages to sbi.bank.in (the old address returned 404).
  { id: "sbi", name: "SBI Careers", organization: "State Bank of India", category: "Banking", url: "https://sbi.bank.in/web/careers/current-openings" },
  { id: "uppbpb", name: "UP Police Board", organization: "UP Police Recruitment & Promotion Board", category: "Police", url: "https://uppbpb.gov.in" },
  { id: "uppsc", name: "UPPSC", organization: "Uttar Pradesh Public Service Commission", category: "State PSC", url: "https://uppsc.up.nic.in" },
  { id: "ctet", name: "CTET", organization: "Central Board of Secondary Education", category: "Teaching", url: "https://ctet.nic.in" },
];
