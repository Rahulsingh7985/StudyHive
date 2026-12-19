// Demo data so the Job Alerts page has something to show.
//
// IMPORTANT: vacancies, fees, salaries and dates below are SAMPLE values.
// Dates are generated relative to today so every status appears in the UI.
// None of these exams are marked "verified" (lastVerifiedAt is empty), and the
// UI tells students to confirm on the official website. Replace with real data
// from the official notifications before launch.
//
// Usage (from /Backend):  npm run seed:exams

import dotenv from "dotenv";
import mongoose from "mongoose";
import Exam from "../models/exam.model.js";

dotenv.config();

// Date-only value (UTC midnight), `n` days from today.
const day = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
};

const exams = [
  {
    name: "SSC Combined Graduate Level (CGL)",
    shortName: "SSC CGL",
    organization: "Staff Selection Commission",
    category: "SSC",
    postName: "Assistant Section Officer, Inspector, Auditor and other Group B/C posts",
    vacancies: 14000,
    minQualification: "graduate",
    qualificationNote: "Bachelor's degree from a recognised university. Some posts need extra subjects.",
    ageMin: 18,
    ageMax: 32,
    fee: { general: 100, reserved: 0, note: "Women, SC, ST, PwD and ex-servicemen are exempt." },
    salary: "Pay Level 4 to Level 8 (7th CPC)",
    dates: {
      notification: day(-12),
      applicationStart: day(-10),
      lastDate: day(9),
      feeLastDate: day(10),
      correctionStart: day(12),
      correctionEnd: day(13),
      admitCard: day(45),
      exam: day(60),
    },
    links: { officialWebsite: "https://ssc.gov.in" },
    sourceUrl: "https://ssc.gov.in",
  },
  {
    name: "SSC Combined Higher Secondary Level (CHSL)",
    shortName: "SSC CHSL",
    organization: "Staff Selection Commission",
    category: "SSC",
    postName: "LDC, JSA, Postal Assistant, Data Entry Operator",
    vacancies: 3700,
    minQualification: "12th",
    ageMin: 18,
    ageMax: 27,
    fee: { general: 100, reserved: 0, note: "Women, SC, ST, PwD and ex-servicemen are exempt." },
    salary: "Pay Level 2 to Level 5 (7th CPC)",
    dates: {
      notification: day(-25),
      applicationStart: day(-24),
      lastDate: day(2),
      feeLastDate: day(3),
      correctionStart: day(5),
      correctionEnd: day(6),
      exam: day(55),
    },
    links: { officialWebsite: "https://ssc.gov.in" },
    sourceUrl: "https://ssc.gov.in",
  },
  {
    name: "SSC Multi Tasking Staff (MTS)",
    shortName: "SSC MTS",
    organization: "Staff Selection Commission",
    category: "SSC",
    postName: "Multi Tasking Staff, Havaldar (CBIC / CBN)",
    vacancies: 8000,
    minQualification: "10th",
    ageMin: 18,
    ageMax: 25,
    fee: { general: 100, reserved: 0 },
    salary: "Pay Level 1 (7th CPC)",
    dates: { notification: day(6), applicationStart: day(7), lastDate: day(37), exam: day(120) },
    links: { officialWebsite: "https://ssc.gov.in" },
    sourceUrl: "https://ssc.gov.in",
  },
  {
    name: "IBPS Probationary Officer (PO)",
    shortName: "IBPS PO",
    organization: "Institute of Banking Personnel Selection",
    category: "Banking",
    postName: "Probationary Officer / Management Trainee",
    vacancies: 4500,
    minQualification: "graduate",
    ageMin: 20,
    ageMax: 30,
    fee: { general: 850, reserved: 175 },
    salary: "Starting basic pay around ₹48,480 plus allowances",
    dates: {
      notification: day(-60),
      applicationStart: day(-58),
      lastDate: day(-35),
      admitCard: day(-3),
      exam: day(8),
    },
    links: { officialWebsite: "https://www.ibps.in", admitCard: "https://www.ibps.in" },
    sourceUrl: "https://www.ibps.in",
  },
  {
    name: "IBPS Clerk",
    shortName: "IBPS Clerk",
    organization: "Institute of Banking Personnel Selection",
    category: "Banking",
    postName: "Clerk (Customer Service Associate)",
    vacancies: 6000,
    minQualification: "graduate",
    ageMin: 20,
    ageMax: 28,
    fee: { general: 850, reserved: 175 },
    salary: "Starting basic pay around ₹24,050 plus allowances",
    dates: {
      notification: day(-3),
      applicationStart: day(-2),
      lastDate: day(19),
      exam: day(75),
    },
    links: { officialWebsite: "https://www.ibps.in" },
    sourceUrl: "https://www.ibps.in",
  },
  {
    name: "SBI Probationary Officer (PO)",
    shortName: "SBI PO",
    organization: "State Bank of India",
    category: "Banking",
    postName: "Probationary Officer",
    vacancies: 600,
    minQualification: "graduate",
    ageMin: 21,
    ageMax: 30,
    fee: { general: 750, reserved: 0, note: "SC, ST and PwD pay no fee." },
    salary: "Starting basic pay around ₹48,480 plus allowances",
    dates: {
      notification: day(-40),
      applicationStart: day(-38),
      lastDate: day(-14),
      exam: day(21),
    },
    links: { officialWebsite: "https://sbi.co.in/web/careers" },
    sourceUrl: "https://sbi.co.in/web/careers",
  },
  {
    name: "RRB Non-Technical Popular Categories (NTPC)",
    shortName: "RRB NTPC",
    organization: "Railway Recruitment Boards",
    category: "Railway",
    postName: "Station Master, Goods Guard, Clerk, Accounts Assistant and others",
    vacancies: 11000,
    minQualification: "12th",
    qualificationNote: "Graduate-level posts need a degree. Undergraduate-level posts need 12th pass.",
    ageMin: 18,
    ageMax: 33,
    fee: { general: 500, reserved: 250, note: "Refund rules apply after appearing in CBT 1." },
    salary: "Pay Level 2 to Level 6 (7th CPC)",
    dates: {
      notification: day(-4),
      applicationStart: day(-3),
      lastDate: day(26),
      correctionStart: day(29),
      correctionEnd: day(35),
      exam: day(110),
    },
    links: { officialWebsite: "https://indianrailways.gov.in" },
    sourceUrl: "https://indianrailways.gov.in",
  },
  {
    name: "RRB Group D (Level 1)",
    shortName: "RRB Group D",
    organization: "Railway Recruitment Boards",
    category: "Railway",
    postName: "Track Maintainer, Pointsman, Assistant (various departments)",
    vacancies: 32000,
    minQualification: "10th",
    qualificationNote: "10th pass or ITI, or NCVT NAC.",
    ageMin: 18,
    ageMax: 33,
    fee: { general: 500, reserved: 250 },
    salary: "Pay Level 1 (7th CPC)",
    dates: {
      notification: day(-120),
      applicationStart: day(-118),
      lastDate: day(-85),
      admitCard: day(-20),
      exam: day(-10),
      answerKey: day(-3),
    },
    links: { officialWebsite: "https://indianrailways.gov.in" },
    sourceUrl: "https://indianrailways.gov.in",
  },
  {
    name: "UPSC Civil Services Examination (CSE)",
    shortName: "UPSC CSE",
    organization: "Union Public Service Commission",
    category: "UPSC",
    postName: "IAS, IPS, IFS and other central services",
    vacancies: 1000,
    minQualification: "graduate",
    ageMin: 21,
    ageMax: 32,
    fee: { general: 100, reserved: 0, note: "Women, SC, ST and PwD are exempt." },
    salary: "Pay Level 10 and above (7th CPC)",
    dates: {
      notification: day(-30),
      applicationStart: day(-29),
      lastDate: day(-9),
      correctionStart: day(-6),
      correctionEnd: day(-4),
      admitCard: day(40),
      exam: day(50),
    },
    links: { officialWebsite: "https://upsc.gov.in" },
    sourceUrl: "https://upsc.gov.in",
  },
  {
    name: "UPSC National Defence Academy (NDA & NA)",
    shortName: "UPSC NDA",
    organization: "Union Public Service Commission",
    category: "Defence",
    postName: "Army, Navy and Air Force wings",
    vacancies: 400,
    minQualification: "12th",
    qualificationNote: "Physics and Maths required for Air Force and Naval wings. Unmarried candidates only.",
    ageMin: 16,
    ageMax: 19,
    ageRelaxation: { obc: 0, scst: 0, ews: 0, pwd: 0 },
    fee: { general: 100, reserved: 0, note: "SC, ST and sons of JCOs / NCOs / ORs are exempt." },
    salary: "Stipend during training, then Pay Level 10",
    dates: {
      notification: day(-6),
      applicationStart: day(-5),
      lastDate: day(15),
      exam: day(95),
    },
    links: { officialWebsite: "https://upsc.gov.in" },
    sourceUrl: "https://upsc.gov.in",
  },
  {
    name: "Agniveer (Indian Army)",
    shortName: "Army Agniveer",
    organization: "Indian Army",
    category: "Defence",
    postName: "Agniveer General Duty, Technical, Clerk / Store Keeper",
    vacancies: 25000,
    minQualification: "10th",
    ageMin: 17,
    ageMax: 21,
    ageRelaxation: { obc: 0, scst: 0, ews: 0, pwd: 0 },
    fee: { general: 250, reserved: 250 },
    salary: "₹30,000 per month in the first year, rising each year",
    dates: {
      notification: day(-100),
      applicationStart: day(-98),
      lastDate: day(-70),
      admitCard: day(-50),
      exam: day(-40),
      result: day(-5),
    },
    links: { officialWebsite: "https://joinindianarmy.nic.in", result: "https://joinindianarmy.nic.in" },
    sourceUrl: "https://joinindianarmy.nic.in",
  },
  {
    name: "UP Police Constable",
    shortName: "UP Police Constable",
    organization: "UP Police Recruitment & Promotion Board",
    category: "Police",
    postName: "Constable (Civil Police)",
    vacancies: 30000,
    minQualification: "12th",
    ageMin: 18,
    ageMax: 22,
    ageRelaxation: { obc: 5, scst: 5, ews: 0, pwd: 10 },
    fee: { general: 400, reserved: 400 },
    salary: "Pay Level 3 (₹21,700 – ₹69,100)",
    dates: {
      notification: day(-2),
      applicationStart: day(-1),
      lastDate: day(29),
      exam: day(100),
    },
    links: { officialWebsite: "https://uppbpb.gov.in" },
    sourceUrl: "https://uppbpb.gov.in",
  },
  {
    name: "UPPSC Combined State / Upper Subordinate Services (PCS)",
    shortName: "UPPSC PCS",
    organization: "Uttar Pradesh Public Service Commission",
    category: "State PSC",
    postName: "SDM, DSP, Block Development Officer and other state services",
    vacancies: 200,
    minQualification: "graduate",
    ageMin: 21,
    ageMax: 40,
    ageRelaxation: { obc: 5, scst: 5, ews: 0, pwd: 15 },
    fee: { general: 125, reserved: 65, note: "Fee differs for SC / ST and PwD. Check the notification." },
    salary: "Pay Level 8 to Level 10",
    dates: { notification: day(12), applicationStart: day(14), lastDate: day(44), exam: day(150) },
    links: { officialWebsite: "https://uppsc.up.nic.in" },
    sourceUrl: "https://uppsc.up.nic.in",
  },
  {
    name: "Central Teacher Eligibility Test (CTET)",
    shortName: "CTET",
    organization: "Central Board of Secondary Education",
    category: "Teaching",
    postName: "Eligibility certificate for Class 1–8 teachers",
    vacancies: 0,
    minQualification: "12th",
    qualificationNote: "12th plus D.El.Ed / B.El.Ed for Paper 1. Graduation plus B.Ed for Paper 2.",
    ageMin: 18,
    ageMax: 99,
    fee: { general: 1000, reserved: 500, note: "Fee for one paper. Both papers cost more." },
    salary: "Eligibility certificate – no salary attached",
    dates: {
      notification: day(-45),
      applicationStart: day(-44),
      lastDate: day(-20),
      admitCard: day(-1),
      exam: day(6),
    },
    links: { officialWebsite: "https://ctet.nic.in", admitCard: "https://ctet.nic.in" },
    sourceUrl: "https://ctet.nic.in",
  },
].map((e) => ({
  ...e,
  slug: e.shortName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
}));

const run = async () => {
  if (!process.env.MONGODB_URL) {
    console.error("MONGODB_URL is not set. Add it to Backend/.env first.");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URL);

  // Upsert by slug so running the seed twice never creates duplicates.
  for (const exam of exams) {
    await Exam.findOneAndUpdate({ slug: exam.slug }, exam, { upsert: true, runValidators: true });
  }
  console.log(`Seeded ${exams.length} sample exams.`);
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
