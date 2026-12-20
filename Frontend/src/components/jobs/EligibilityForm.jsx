import { QUALIFICATIONS, RESERVATIONS } from "../../utils/exams";

const field =
  "w-full bg-[#141427] border border-white/10 rounded-lg px-3 py-2.5 text-base sm:text-sm sm:py-2 text-white outline-none focus:border-purple-500";

export default function EligibilityForm({ profile, onChange, eligibleOnly, onEligibleOnlyChange }) {
  const set = (key) => (e) => onChange({ ...profile, [key]: e.target.value });
  const complete = profile.qualification || profile.dob;

  return (
    <div className="rounded-xl p-3 sm:p-4 mb-4" style={{ background: "#1e1e2f", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm sm:text-xs text-slate-400">
          Highest qualification
          <select className={`${field} mt-1`} value={profile.qualification} onChange={set("qualification")}>
            <option value="">Select</option>
            {QUALIFICATIONS.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm sm:text-xs text-slate-400">
          Date of birth
          <input type="date" className={`${field} mt-1`} value={profile.dob} onChange={set("dob")} />
        </label>

        <label className="text-sm sm:text-xs text-slate-400">
          Category
          <select className={`${field} mt-1`} value={profile.reservation} onChange={set("reservation")}>
            {RESERVATIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex items-center gap-3 mt-3 sm:mt-4 text-sm text-slate-300 cursor-pointer w-fit min-h-11 sm:min-h-0">
        <input
          type="checkbox"
          className="accent-purple-500 w-5 h-5 sm:w-4 sm:h-4"
          checked={eligibleOnly}
          disabled={!complete}
          onChange={(e) => onEligibleOnlyChange(e.target.checked)}
        />
        Show only exams I can apply for
      </label>
      <p className="text-xs text-slate-500 mt-2">
        Saved on this device only. Age is checked on the exam's cutoff date, using the standard central government
        relaxation. Always confirm in the official notification.
      </p>
    </div>
  );
}
