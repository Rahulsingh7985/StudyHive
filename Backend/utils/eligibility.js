const RANK = { "10th": 1, "12th": 2, diploma: 3, graduate: 4, postgraduate: 5 };

// Completed years between dob and a reference date (UTC date parts).
export const ageOn = (dob, onDate) => {
  const b = new Date(dob);
  const r = new Date(onDate);
  let years = r.getUTCFullYear() - b.getUTCFullYear();
  const beforeBirthday =
    r.getUTCMonth() < b.getUTCMonth() ||
    (r.getUTCMonth() === b.getUTCMonth() && r.getUTCDate() < b.getUTCDate());
  if (beforeBirthday) years -= 1;
  return years;
};

const relaxationFor = (exam, category) => {
  const r = exam.ageRelaxation || {};
  if (category === "obc") return r.obc ?? 0;
  if (category === "sc" || category === "st") return r.scst ?? 0;
  if (category === "ews") return r.ews ?? 0;
  if (category === "pwd") return r.pwd ?? 0;
  return 0;
};

// profile: { qualification, dob, category }. Any missing field is skipped.
export const checkEligibility = (exam, profile = {}) => {
  const reasons = [];
  const { qualification, dob, category } = profile;

  if (qualification && RANK[qualification] && RANK[qualification] < RANK[exam.minQualification]) {
    reasons.push("qualification");
  }

  const cutoff = exam.ageCutoffDate || exam.dates?.lastDate;
  if (dob && cutoff && !Number.isNaN(new Date(dob).getTime())) {
    const age = ageOn(dob, cutoff);
    const max = exam.ageMax + relaxationFor(exam, category);
    if (age < (exam.ageMin ?? 0)) reasons.push("age_min");
    if (age > max) reasons.push("age_max");
  }

  return { eligible: reasons.length === 0, reasons };
};
