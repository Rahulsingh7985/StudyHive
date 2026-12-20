import { Bookmark, BookmarkCheck, Users, GraduationCap } from "lucide-react";
import StatusBadge from "./StatusBadge";
import { daysLeftText, urgencyClass, formatDate, REASON_TEXT, QUALIFICATIONS } from "../../utils/exams";

const qualLabel = (v) => QUALIFICATIONS.find((q) => q.value === v)?.label || v;

export default function ExamCard({ exam, isFollowing, onOpen, onToggleFollow }) {
  const countdown = daysLeftText(exam.daysLeft);
  const lastDate = formatDate(exam.dates?.lastDate);

  return (
    <article
      onClick={() => onOpen(exam)}
      className="rounded-xl p-4 sm:p-5 cursor-pointer transition-colors hover:border-purple-500/40 active:bg-white/[0.03] flex flex-col gap-3 sm:gap-4"
      style={{ background: "#1e1e2f", border: "1px solid rgba(255,255,255,0.06)" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-white leading-snug">{exam.shortName || exam.name}</h3>
          <p className="text-xs text-slate-500 mt-1 truncate">{exam.organization}</p>
        </div>
        <button
          aria-label={isFollowing ? `Unfollow ${exam.shortName || exam.name}` : `Follow ${exam.shortName || exam.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFollow(exam);
          }}
          className={`shrink-0 w-11 h-11 -mt-2 -mr-2 sm:w-auto sm:h-auto sm:p-1.5 sm:m-0 flex items-center justify-center rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
            isFollowing ? "text-purple-300 bg-purple-500/15" : "text-slate-500 hover:text-white"
          }`}
        >
          {isFollowing ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={exam.status} />
        <span className="text-xs text-slate-400 px-2.5 py-1 rounded-full border border-white/10">{exam.category}</span>
      </div>

      {exam.status === "form_open" && lastDate && (
        <div>
          <p className={`text-sm font-semibold ${urgencyClass(exam.daysLeft)}`}>{countdown}</p>
          <p className="text-xs text-slate-500">Last date to apply: {lastDate}</p>
        </div>
      )}
      {exam.status === "upcoming" && exam.dates?.applicationStart && (
        <p className="text-xs text-slate-400">Applications start {formatDate(exam.dates.applicationStart)}</p>
      )}
      {exam.status === "form_closed" && lastDate && (
        <p className="text-xs text-slate-400">Applications closed on {lastDate}</p>
      )}
      {exam.status === "admit_card" && exam.dates?.exam && (
        <p className="text-xs text-slate-300">Exam on {formatDate(exam.dates.exam)}</p>
      )}
      {exam.status === "exam_over" && <p className="text-xs text-slate-400">Exam held {formatDate(exam.dates?.exam)}</p>}
      {exam.status === "result_declared" && (
        <p className="text-xs text-slate-300">Result declared {formatDate(exam.dates?.result)}</p>
      )}

      <div className="mt-auto pt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 border-t border-white/5">
        {exam.vacancies > 0 && (
          <span className="flex items-center gap-1.5">
            <Users size={13} /> {exam.vacancies.toLocaleString("en-IN")} posts
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <GraduationCap size={13} /> {qualLabel(exam.minQualification)}
        </span>
      </div>

      {exam.eligibility && (
        <p className={`text-xs ${exam.eligibility.eligible ? "text-emerald-300" : "text-red-300"}`}>
          {exam.eligibility.eligible
            ? "You meet the age and qualification rules"
            : REASON_TEXT[exam.eligibility.reasons[0]]}
        </p>
      )}
    </article>
  );
}
