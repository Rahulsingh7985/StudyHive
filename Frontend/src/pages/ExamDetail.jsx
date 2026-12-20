import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Bookmark, BookmarkCheck, CalendarPlus, ExternalLink } from "lucide-react";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import StatusBadge from "../components/jobs/StatusBadge";
import { useExams } from "../hooks/useExams";
import {
  TIMELINE,
  STAGES,
  QUALIFICATIONS,
  formatDate,
  feeText,
  daysLeftText,
  urgencyClass,
  downloadIcs,
} from "../utils/exams";

const startOfTodayUtc = () => {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
};

const LINKS = [
  { key: "officialWebsite", label: "Official website" },
  { key: "notificationPdf", label: "Notification PDF" },
  { key: "apply", label: "Apply online" },
  { key: "admitCard", label: "Admit card" },
  { key: "result", label: "Result" },
];

const Fact = ({ label, children }) => (
  <div>
    <dt className="text-xs text-slate-500">{label}</dt>
    <dd className="text-sm text-slate-200 mt-0.5">{children}</dd>
  </div>
);

export default function ExamDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { getExam, getFollowed, followExam, unfollowExam, updateStage } = useExams();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [exam, setExam] = useState(null);
  const [follow, setFollow] = useState(null); // { stage } or null
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [examRes, followRes] = await Promise.all([getExam(slug), getFollowed().catch(() => ({ data: [] }))]);
      setExam(examRes.data);
      setFollow(followRes.data.find((f) => f.exam._id === examRes.data._id) || null);
    } catch (err) {
      setError(err.message || "Could not load this exam");
    } finally {
      setLoading(false);
    }
  }, [getExam, getFollowed, slug]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleFollow = async () => {
    try {
      if (follow) {
        await unfollowExam(exam._id);
        setFollow(null);
        showToast("Removed from your exams");
      } else {
        const res = await followExam(exam._id);
        setFollow({ stage: res.data.stage });
        showToast("Following. Find it under My exams");
      }
    } catch (err) {
      showToast(err.message || "Could not update", "error");
    }
  };

  const changeStage = async (stage) => {
    try {
      await updateStage(exam._id, stage);
      setFollow({ stage });
      showToast("Progress saved");
    } catch (err) {
      showToast(err.message || "Could not save progress", "error");
    }
  };

  const today = startOfTodayUtc();
  const milestones = exam ? TIMELINE.filter((m) => exam.dates?.[m.key]) : [];
  // The first milestone that has not happened yet is the "next" one.
  const nextKey = milestones.find((m) => new Date(exam.dates[m.key]).getTime() >= today)?.key;

  // The one thing a student most likely wants to do next, depending on where the exam is.
  const primary = !exam
    ? null
    : exam.status === "form_open" && exam.links?.apply
      ? { href: exam.links.apply, label: "Apply online" }
      : exam.status === "admit_card" && exam.links?.admitCard
        ? { href: exam.links.admitCard, label: "Download admit card" }
        : exam.status === "result_declared" && exam.links?.result
          ? { href: exam.links.result, label: "View result" }
          : exam.links?.officialWebsite
            ? { href: exam.links.officialWebsite, label: "Official website" }
            : null;

  const qual = exam && QUALIFICATIONS.find((q) => q.value === exam.minQualification)?.label;
  const links = exam ? LINKS.filter((l) => exam.links?.[l.key]) : [];

  return (
    <div className="flex h-screen text-white relative overflow-hidden" style={{ background: "#1e1e2f", height: "100dvh" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col p-3 sm:p-6 min-w-0 overflow-hidden">
        <Navbar onMenuClick={() => setSidebarOpen(true)} />

        <div className="flex-1 rounded-xl overflow-y-auto px-4 sm:px-6 py-3 sm:py-5" style={{ background: "#141427" }}>
          <button
            onClick={() => navigate("/jobs")}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-white mb-2 sm:mb-4 min-h-11 -ml-1 pr-4"
          >
            <ArrowLeft size={16} /> All exams
          </button>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div
                className="w-8 h-8 rounded-full border-2 border-transparent animate-spin"
                style={{ borderTopColor: "#c084fc" }}
              />
            </div>
          ) : error ? (
            <div className="py-20 text-center">
              <p className="text-sm text-red-300">{error}</p>
              <button onClick={() => navigate("/jobs")} className="mt-4 text-sm px-5 min-h-11 inline-flex items-center rounded-lg bg-purple-600 hover:bg-purple-500">
                Back to all exams
              </button>
            </div>
          ) : (
            <div className="max-w-4xl">
              {/* Title */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-semibold text-white leading-snug">{exam.name}</h1>
                  <p className="text-sm text-slate-400 mt-1">{exam.organization}</p>
                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    <StatusBadge status={exam.status} />
                    {exam.status === "form_open" && exam.daysLeft !== null && (
                      <span className={`text-sm font-semibold ${urgencyClass(exam.daysLeft)}`}>
                        {daysLeftText(exam.daysLeft)}
                      </span>
                    )}
                  </div>
                  {exam.status === "form_open" && exam.dates?.lastDate && (
                    <p className="text-sm text-slate-300 mt-2">
                      Last date to apply: <span className="text-white font-medium">{formatDate(exam.dates.lastDate)}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                  {primary && (
                    <a
                      href={primary.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hidden sm:inline-flex items-center justify-center gap-2 text-sm px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500"
                    >
                      {primary.label} <ExternalLink size={15} />
                    </a>
                  )}
                  <button
                    onClick={toggleFollow}
                    className={`hidden sm:flex items-center justify-center gap-2 text-sm px-4 py-2 rounded-lg border transition-colors ${
                      follow
                        ? "border-purple-500/50 bg-purple-500/15 text-purple-200"
                        : "border-white/15 text-slate-200 hover:border-purple-500/50"
                    }`}
                  >
                    {follow ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                    {follow ? "Following" : "Follow"}
                  </button>
                  <button
                    onClick={() => downloadIcs(exam)}
                    className="flex items-center justify-center gap-2 text-sm px-4 min-h-11 sm:min-h-0 sm:py-2 rounded-lg border border-white/15 text-slate-200 hover:border-purple-500/50"
                  >
                    <CalendarPlus size={16} /> Add to calendar
                  </button>
                </div>
              </div>

              {/* Trust note */}
              <p
                className={`text-xs mt-4 px-3 py-2 rounded-lg ${
                  exam.isVerified ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-200"
                }`}
              >
                {exam.isVerified
                  ? `Checked against the official source on ${formatDate(exam.lastVerifiedAt)}.`
                  : "These details have not been checked against the official notification yet. Confirm on the official website before you apply."}
              </p>

              {/* Progress tracker */}
              {follow && (
                <label className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3 mt-4 text-sm text-slate-300">
                  My progress
                  <select
                    value={follow.stage}
                    onChange={(e) => changeStage(e.target.value)}
                    className="w-full sm:w-auto bg-[#1e1e2f] border border-white/10 rounded-lg px-3 min-h-11 sm:min-h-0 sm:py-1.5 text-base sm:text-sm text-white outline-none focus:border-purple-500"
                  >
                    {STAGES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="grid gap-4 sm:gap-6 lg:grid-cols-5 mt-5 sm:mt-6">
                {/* Timeline */}
                <section className="lg:col-span-3 rounded-xl p-4 sm:p-5" style={{ background: "#1e1e2f" }}>
                  <h2 className="font-semibold text-white mb-4">Important dates</h2>
                  {milestones.length === 0 ? (
                    <p className="text-sm text-slate-400">Dates have not been announced yet.</p>
                  ) : (
                    <ol className="space-y-0">
                      {milestones.map((m, i) => {
                        const time = new Date(exam.dates[m.key]).getTime();
                        const isPast = time < today;
                        const isNext = m.key === nextKey;
                        return (
                          <li key={m.key} className="flex gap-4">
                            <div className="flex flex-col items-center">
                              <span
                                className={`w-3 h-3 rounded-full mt-1.5 shrink-0 ${
                                  isNext ? "bg-purple-400 ring-4 ring-purple-400/20" : isPast ? "bg-slate-500" : "border-2 border-slate-500"
                                }`}
                              />
                              {i < milestones.length - 1 && <span className="w-px flex-1 bg-white/10 my-1" />}
                            </div>
                            <div className="pb-5">
                              <p className={`text-sm ${isNext ? "text-white font-medium" : isPast ? "text-slate-500" : "text-slate-300"}`}>
                                {m.label}
                              </p>
                              <p className={`text-xs mt-0.5 ${isNext ? "text-purple-300" : "text-slate-500"}`}>
                                {formatDate(exam.dates[m.key])}
                                {isNext && " · next"}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </section>

                {/* Facts + links */}
                <div className="lg:col-span-2 space-y-6">
                  <section className="rounded-xl p-4 sm:p-5" style={{ background: "#1e1e2f" }}>
                    <h2 className="font-semibold text-white mb-4">Eligibility and fee</h2>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
                      <Fact label="Vacancies">{exam.vacancies > 0 ? exam.vacancies.toLocaleString("en-IN") : "Not applicable"}</Fact>
                      <Fact label="Minimum qualification">{qual}</Fact>
                      <Fact label="Age limit">
                        {exam.ageMin} to {exam.ageMax} years
                      </Fact>
                      <Fact label="Application fee">{feeText(exam.fee)}</Fact>
                      {exam.salary && (
                        <div className="col-span-2">
                          <Fact label="Pay">{exam.salary}</Fact>
                        </div>
                      )}
                      {exam.postName && (
                        <div className="col-span-2">
                          <Fact label="Posts">{exam.postName}</Fact>
                        </div>
                      )}
                    </dl>
                    {(exam.qualificationNote || exam.fee?.note) && (
                      <div className="mt-4 pt-4 border-t border-white/5 space-y-2 text-xs text-slate-400">
                        {exam.qualificationNote && <p>{exam.qualificationNote}</p>}
                        {exam.fee?.note && <p>{exam.fee.note}</p>}
                      </div>
                    )}
                    <p className="text-xs text-slate-500 mt-4">
                      Age relaxation: OBC {exam.ageRelaxation?.obc ?? 0}, SC/ST {exam.ageRelaxation?.scst ?? 0}, PwD{" "}
                      {exam.ageRelaxation?.pwd ?? 0} years.
                    </p>
                  </section>

                  {links.length > 0 && (
                    <section className="rounded-xl p-4 sm:p-5" style={{ background: "#1e1e2f" }}>
                      <h2 className="font-semibold text-white mb-3">Official links</h2>
                      <ul className="space-y-2">
                        {links.map((l) => (
                          <li key={l.key}>
                            <a
                              href={exam.links[l.key]}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between text-sm text-purple-300 hover:text-purple-200 py-3 sm:py-1 min-h-11 sm:min-h-0"
                            >
                              {l.label} <ExternalLink size={14} />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
              </div>
              <div className="h-24 sm:hidden" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>

      {/* Phones: Follow and the main action stay in reach while scrolling */}
      {exam && !loading && !error && (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-[5] flex gap-2 p-3 bg-[#141427]/95 backdrop-blur border-t border-white/10">
          <button
            onClick={toggleFollow}
            aria-label={follow ? "Unfollow this exam" : "Follow this exam"}
            className={`flex items-center justify-center gap-2 min-h-11 rounded-lg border text-sm transition-colors ${
              primary ? "w-11 shrink-0" : "flex-1"
            } ${follow ? "border-purple-500/50 bg-purple-500/15 text-purple-200" : "border-white/15 text-slate-200"}`}
          >
            {follow ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
            {!primary && (follow ? "Following" : "Follow")}
          </button>
          {primary && (
            <a
              href={primary.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-11 flex items-center justify-center gap-2 rounded-lg bg-purple-600 active:bg-purple-500 text-sm font-medium"
            >
              {primary.label} <ExternalLink size={15} />
            </a>
          )}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 text-center sm:text-left px-4 py-3 rounded-lg text-sm shadow-lg z-30 ${
            toast.type === "error" ? "bg-red-500/90" : "bg-purple-600"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
