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

export const SOURCES = [
  { id: "ssc", name: "SSC", organization: "Staff Selection Commission", category: "SSC", url: "https://ssc.gov.in" },
  { id: "ibps", name: "IBPS", organization: "Institute of Banking Personnel Selection", category: "Banking", url: "https://www.ibps.in" },
  { id: "upsc", name: "UPSC", organization: "Union Public Service Commission", category: "UPSC", url: "https://upsc.gov.in" },
  { id: "sbi", name: "SBI Careers", organization: "State Bank of India", category: "Banking", url: "https://sbi.co.in/web/careers" },
  { id: "army", name: "Join Indian Army", organization: "Indian Army", category: "Defence", url: "https://joinindianarmy.nic.in" },
  { id: "uppbpb", name: "UP Police Board", organization: "UP Police Recruitment & Promotion Board", category: "Police", url: "https://uppbpb.gov.in" },
  { id: "uppsc", name: "UPPSC", organization: "Uttar Pradesh Public Service Commission", category: "State PSC", url: "https://uppsc.up.nic.in" },
  { id: "ctet", name: "CTET", organization: "Central Board of Secondary Education", category: "Teaching", url: "https://ctet.nic.in" },
];
