import { useState, useEffect, useRef } from "react";
import { CATEGORIES, QUALIFICATIONS, TIMELINE } from "../../utils/exams";

const BASE =
  "w-full bg-[#141427] border rounded-lg px-3 py-2.5 sm:py-2 text-base sm:text-sm text-white outline-none focus:border-purple-500 min-w-0";

const Field = ({ label, auto, children, className = "" }) => (
  <label className={`text-sm sm:text-xs text-slate-400 ${className}`}>
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {label}
      {auto && <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200">auto-filled</span>}
    </span>
    <div className="mt-1">{children}</div>
  </label>
);

const BASIS_TEXT = {
  official: { cls: "bg-emerald-500/10 text-emerald-200", text: "Filled from the official notification." },
  mixed: { cls: "bg-amber-500/10 text-amber-200", text: "Filled from the official notification and a third-party page." },
  third_party: { cls: "bg-amber-500/10 text-amber-200", text: "Filled from a third-party page, not an official source." },
  none: { cls: "bg-slate-500/10 text-slate-300", text: "Nothing could be read from this page." },
};

// Reads the notice when opened and fills what it can. Everything stays editable, and
// anything filled in automatically is marked so it gets checked.
export default function DraftReviewForm({ draft, onSubmit, onCancel, onEnrich, saving }) {
  const lead = Boolean(draft.leadOnly);
  const isPdf = /\.pdf($|\?)/i.test(draft.url);

  const [form, setForm] = useState({
    name: draft.title,
    shortName: "",
    organization: draft.organization || "",
    category: draft.category || "Other",
    minQualification: "",
    ageMin: 18,
    ageMax: "",
    ageCutoffDate: "",
    vacancies: draft.vacancies ?? "",
    feeGeneral: "",
    feeReserved: "",
    dates: Object.fromEntries((draft.detectedDates || []).filter((d) => d.field !== "unknown").map((d) => [d.field, d.date])),
    officialWebsite: "",
    notificationPdf: isPdf && !lead ? draft.url : "",
    apply: "",
    sourceUrl: lead ? "" : draft.url,
  });
  const [auto, setAuto] = useState(() => new Set());
  const [reading, setReading] = useState(true);
  const [result, setResult] = useState(null); // { basis, notes } or { error }
  const touched = useRef(new Set()); // fields the person typed in; never overwritten

  const markTouched = (key) => {
    touched.current.add(key);
    setAuto((a) => {
      const n = new Set(a);
      n.delete(key);
      return n;
    });
  };
  const change = (key, e) => {
    const value = e.target.value;
    markTouched(key);
    setForm((f) => ({ ...f, [key]: value }));
  };
  const changeDate = (key, e) => {
    const value = e.target.value;
    markTouched(`date:${key}`);
    setForm((f) => ({ ...f, dates: { ...f.dates, [key]: value } }));
  };

  // Works out what to fill first (plain objects, no state), then applies it in one update.
  const apply = (data) => {
    const filled = new Set();
    const patch = {};
    const datePatch = {};
    const put = (key, value) => {
      if (value === undefined || value === null || value === "" || touched.current.has(key)) return;
      patch[key] = value;
      filled.add(key);
    };

    const fields = data.fields || {};
    for (const [k, v] of Object.entries(fields.dates || {})) {
      if (touched.current.has(`date:${k}`)) continue;
      datePatch[k] = v;
      filled.add(`date:${k}`);
    }
    put("ageMin", fields.ageMin);
    put("ageMax", fields.ageMax);
    put("ageCutoffDate", fields.ageCutoffDate);
    put("vacancies", fields.vacancies);
    put("minQualification", fields.minQualification);
    if (!draft.organization) put("organization", fields.organization); // keep a name the source already gave
    put("notificationPdf", data.links?.notificationPdf);
    put("apply", data.links?.apply);
    put("officialWebsite", data.links?.officialWebsite);
    // A third-party page needs an official link; a page that is itself official keeps its own address.
    if (lead) put("sourceUrl", data.suggestedSourceUrl);

    setForm((f) => ({ ...f, ...patch, dates: { ...f.dates, ...datePatch } }));
    setAuto(filled);
  };

  // Asks the server to read the notice. Called when the form opens (state already says
  // "reading") and again from the "Read again" button.
  const load = async (refresh) => {
    try {
      const res = await onEnrich(refresh);
      apply(res.data);
      setResult({ basis: res.data.basis, notes: res.data.notes || [] });
    } catch (err) {
      setResult({ error: err.message });
    } finally {
      setReading(false);
    }
  };

  const readAgain = () => {
    setReading(true);
    setResult(null);
    load(true);
  };

  useEffect(() => {
    // Read once, when the form opens. The state updates happen after the request returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cls = (key) => `${BASE} ${auto.has(key) ? "border-purple-400/60" : "border-white/10"}`;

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
      ageCutoffDate: form.ageCutoffDate,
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

  const basis = result && !result.error ? BASIS_TEXT[result.basis] || BASIS_TEXT.none : null;

  return (
    <form onSubmit={submit} className="mt-4 pt-4 border-t border-white/10 space-y-4">
      {/* Status of the automatic reading */}
      {reading ? (
        <div className="flex items-center gap-3 text-xs text-slate-300 bg-white/5 rounded-lg px-3 py-2">
          <span className="w-4 h-4 rounded-full border-2 border-transparent animate-spin" style={{ borderTopColor: "#c084fc" }} />
          Reading the notice to fill dates and details…
        </div>
      ) : result?.error ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-red-200 bg-red-500/10 rounded-lg px-3 py-2">
          <span>{result.error}. Fill the form by hand from the official notice.</span>
          <button type="button" onClick={readAgain} className="text-purple-300 hover:text-purple-200 min-h-11 sm:min-h-0 px-2 -mx-2">
            Try again
          </button>
        </div>
      ) : (
        <div className={`flex flex-wrap items-center justify-between gap-2 text-xs rounded-lg px-3 py-2 ${basis.cls}`}>
          <span>
            {basis.text} {result.notes.join(" ")}
          </span>
          <button type="button" onClick={readAgain} className="text-purple-300 hover:text-purple-200 shrink-0 min-h-11 sm:min-h-0 px-2 -mx-2">
            Read again
          </button>
        </div>
      )}

      <p className="text-xs text-amber-200 bg-amber-500/10 rounded-lg px-3 py-2">
        {lead
          ? "This notice was found on a third-party site. Open the official notification and check every auto-filled value against it. Publishing needs the official link."
          : "Check every auto-filled value (marked in purple) against the official notice before publishing."}
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Exam name" className="sm:col-span-2">
          <input className={cls("name")} value={form.name} onChange={(e) => change("name", e)} required />
        </Field>
        <Field label="Short name (used in the web address)">
          <input className={cls("shortName")} value={form.shortName} onChange={(e) => change("shortName", e)} placeholder="SSC CGL 2027" />
        </Field>
        <Field label="Conducting body" auto={auto.has("organization")}>
          <input className={cls("organization")} value={form.organization} onChange={(e) => change("organization", e)} required />
        </Field>
        <Field label="Category">
          <select className={cls("category")} value={form.category} onChange={(e) => change("category", e)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Minimum qualification" auto={auto.has("minQualification")}>
          <select className={cls("minQualification")} value={form.minQualification} onChange={(e) => change("minQualification", e)} required>
            <option value="">Select</option>
            {QUALIFICATIONS.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Minimum age" auto={auto.has("ageMin")}>
          <input type="number" min="14" className={cls("ageMin")} value={form.ageMin} onChange={(e) => change("ageMin", e)} />
        </Field>
        <Field label="Maximum age (general category)" auto={auto.has("ageMax")}>
          <input type="number" min="14" className={cls("ageMax")} value={form.ageMax} onChange={(e) => change("ageMax", e)} required />
        </Field>
        <Field label="Age is counted on" auto={auto.has("ageCutoffDate")}>
          <input type="date" className={cls("ageCutoffDate")} value={form.ageCutoffDate} onChange={(e) => change("ageCutoffDate", e)} />
        </Field>
        <Field label="Vacancies" auto={auto.has("vacancies")}>
          <input type="number" min="0" className={cls("vacancies")} value={form.vacancies} onChange={(e) => change("vacancies", e)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fee, general (₹)">
            <input type="number" min="0" className={cls("feeGeneral")} value={form.feeGeneral} onChange={(e) => change("feeGeneral", e)} />
          </Field>
          <Field label="Fee, others (₹)">
            <input type="number" min="0" className={cls("feeReserved")} value={form.feeReserved} onChange={(e) => change("feeReserved", e)} />
          </Field>
        </div>
      </div>

      <div>
        <p className="text-xs text-slate-400 mb-2">Important dates</p>
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
          {TIMELINE.map((m) => (
            <Field key={m.key} label={m.label} auto={auto.has(`date:${m.key}`)}>
              <input
                type="date"
                className={cls(`date:${m.key}`)}
                value={form.dates[m.key] || ""}
                onChange={(e) => changeDate(m.key, e)}
              />
            </Field>
          ))}
        </div>
        <p className="text-xs text-slate-500 mt-2">
          Dates that say “as per schedule” or “notify soon” are left empty. Add them later when announced.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Official website" auto={auto.has("officialWebsite")}>
          <input className={cls("officialWebsite")} value={form.officialWebsite} onChange={(e) => change("officialWebsite", e)} placeholder="https://" />
        </Field>
        <Field label="Notification PDF" auto={auto.has("notificationPdf")}>
          <input className={cls("notificationPdf")} value={form.notificationPdf} onChange={(e) => change("notificationPdf", e)} placeholder="https://" />
        </Field>
        <Field label="Apply link" auto={auto.has("apply")}>
          <input className={cls("apply")} value={form.apply} onChange={(e) => change("apply", e)} placeholder="https://" />
        </Field>
        <Field
          label={lead ? "Official notification or website link (required)" : "Source page to monitor for changes"}
          auto={auto.has("sourceUrl")}
        >
          <input
            className={cls("sourceUrl")}
            value={form.sourceUrl}
            onChange={(e) => change("sourceUrl", e)}
            required={lead}
            placeholder={lead ? "https://… (official site)" : ""}
          />
        </Field>
      </div>

      <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3">
        <button
          type="submit"
          disabled={saving}
          className="text-sm px-4 min-h-11 sm:min-h-0 sm:py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50"
        >
          {saving ? "Publishing…" : "I have checked it, publish"}
        </button>
        <button type="button" onClick={onCancel} className="text-sm px-4 min-h-11 sm:min-h-0 sm:py-2 rounded-lg border border-white/15 text-slate-300">
          Cancel
        </button>
      </div>
    </form>
  );
}
