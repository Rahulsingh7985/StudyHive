import { useState } from "react";
import { CATEGORIES, QUALIFICATIONS, TIMELINE } from "../../utils/exams";

const input =
  "w-full bg-[#141427] border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-purple-500";

const Field = ({ label, children, className = "" }) => (
  <label className={`text-xs text-slate-400 ${className}`}>
    {label}
    <div className="mt-1">{children}</div>
  </label>
);

// Pre-fills what was detected on the page. The reviewer must check everything
// against the official notification before publishing.
export default function DraftReviewForm({ draft, onSubmit, onCancel, saving }) {
  const detected = Object.fromEntries((draft.detectedDates || []).filter((d) => d.field !== "unknown").map((d) => [d.field, d.date]));
  const isPdf = /\.pdf($|\?)/i.test(draft.url);
  // Lead-only drafts come from a third-party site. The official link must be pasted by hand.
  const lead = Boolean(draft.leadOnly);

  const [form, setForm] = useState({
    name: draft.title,
    shortName: "",
    organization: draft.organization || "",
    category: draft.category || "Other",
    minQualification: "",
    ageMin: 18,
    ageMax: "",
    vacancies: draft.vacancies ?? "",
    feeGeneral: "",
    feeReserved: "",
    dates: detected,
    officialWebsite: "",
    notificationPdf: isPdf && !lead ? draft.url : "",
    apply: "",
    sourceUrl: lead ? "" : draft.url,
  });

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setDate = (key) => (e) => setForm((f) => ({ ...f, dates: { ...f.dates, [key]: e.target.value } }));

  const submit = (e) => {
    e.preventDefault();
    onSubmit({
      name: form.name,
      shortName: form.shortName,
      organization: form.organization,
      category: form.category,
      minQualification: form.minQualification,
      ageMin: form.ageMin === "" ? "" : Number(form.ageMin),
      ageMax: form.ageMax === "" ? "" : Number(form.ageMax),
      vacancies: form.vacancies === "" ? "" : Number(form.vacancies),
      fee: {
        general: form.feeGeneral === "" ? "" : Number(form.feeGeneral),
        reserved: form.feeReserved === "" ? "" : Number(form.feeReserved),
      },
      dates: form.dates,
      links: {
        officialWebsite: form.officialWebsite || (lead || isPdf ? "" : draft.url),
        notificationPdf: form.notificationPdf,
        apply: form.apply,
      },
      sourceUrl: form.sourceUrl,
    });
  };

  return (
    <form onSubmit={submit} className="mt-4 pt-4 border-t border-white/10 space-y-4">
      {lead ? (
        <p className="text-xs text-amber-200 bg-amber-500/10 rounded-lg px-3 py-2">
          This notice was found on Sarkari Result, which is not an official site. Open it to find the exam, then open the
          official notification and copy the details from there. Paste the official link below. You cannot publish
          without it.
        </p>
      ) : (
        <p className="text-xs text-amber-200 bg-amber-500/10 rounded-lg px-3 py-2">
          Dates below were guessed from text on the page. Open the notice and confirm each one before publishing.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Exam name" className="sm:col-span-2">
          <input className={input} value={form.name} onChange={set("name")} required />
        </Field>
        <Field label="Short name (used in the web address)">
          <input className={input} value={form.shortName} onChange={set("shortName")} placeholder="SSC CGL 2027" />
        </Field>
        <Field label="Conducting body">
          <input className={input} value={form.organization} onChange={set("organization")} required />
        </Field>
        <Field label="Category">
          <select className={input} value={form.category} onChange={set("category")}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Minimum qualification">
          <select className={input} value={form.minQualification} onChange={set("minQualification")} required>
            <option value="">Select</option>
            {QUALIFICATIONS.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Minimum age">
          <input type="number" min="14" className={input} value={form.ageMin} onChange={set("ageMin")} />
        </Field>
        <Field label="Maximum age (general category)">
          <input type="number" min="14" className={input} value={form.ageMax} onChange={set("ageMax")} required />
        </Field>
        <Field label="Vacancies">
          <input type="number" min="0" className={input} value={form.vacancies} onChange={set("vacancies")} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fee, general (₹)">
            <input type="number" min="0" className={input} value={form.feeGeneral} onChange={set("feeGeneral")} />
          </Field>
          <Field label="Fee, others (₹)">
            <input type="number" min="0" className={input} value={form.feeReserved} onChange={set("feeReserved")} />
          </Field>
        </div>
      </div>

      <div>
        <p className="text-xs text-slate-400 mb-2">Important dates</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {TIMELINE.map((m) => (
            <Field key={m.key} label={m.label}>
              <input type="date" className={input} value={form.dates[m.key] || ""} onChange={setDate(m.key)} />
            </Field>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Official website">
          <input className={input} value={form.officialWebsite} onChange={set("officialWebsite")} placeholder="https://" />
        </Field>
        <Field label="Notification PDF">
          <input className={input} value={form.notificationPdf} onChange={set("notificationPdf")} placeholder="https://" />
        </Field>
        <Field label="Apply link">
          <input className={input} value={form.apply} onChange={set("apply")} placeholder="https://" />
        </Field>
        <Field label={lead ? "Official notification or website link (required)" : "Source page to monitor for changes"}>
          <input
            className={input}
            value={form.sourceUrl}
            onChange={set("sourceUrl")}
            required={lead}
            placeholder={lead ? "https://ssc.gov.in/... (official site)" : ""}
          />
        </Field>
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="text-sm px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50"
        >
          {saving ? "Publishing…" : "I have checked it, publish"}
        </button>
        <button type="button" onClick={onCancel} className="text-sm px-4 py-2 rounded-lg border border-white/15 text-slate-300">
          Cancel
        </button>
      </div>
    </form>
  );
}
