import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search, SlidersHorizontal } from "lucide-react";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import ExamCard from "../components/jobs/ExamCard";
import EligibilityForm from "../components/jobs/EligibilityForm";
import { useExams } from "../hooks/useExams";
import { CATEGORIES, STAGES, loadProfile, saveProfile } from "../utils/exams";

const STAT_FILTERS = [
  { key: "form_open", label: "Form open", stat: "formOpen" },
  { key: "closing_soon", label: "Closing in 7 days", stat: "closingSoon" },
  { key: "admit_card", label: "Admit card out", stat: "admitCard" },
  { key: "result_declared", label: "Results", stat: "resultDeclared" },
];

export default function JobAlerts() {
  const navigate = useNavigate();
  const { listExams, getFollowed, followExam, unfollowExam, updateStage } = useExams();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tab, setTab] = useState("all"); // all | mine
  const [exams, setExams] = useState([]);
  const [stats, setStats] = useState({ total: 0, formOpen: 0, closingSoon: 0, admitCard: 0, resultDeclared: 0 });
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalExams: 0 });
  const [followed, setFollowed] = useState([]); // [{ _id, stage, exam }]
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const [profile, setProfile] = useState(loadProfile);
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [showEligibility, setShowEligibility] = useState(false);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Wait for the student to stop typing before calling the API.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const followedIds = useMemo(() => new Set(followed.map((f) => f.exam._id)), [followed]);

  const fetchFollowed = useCallback(async () => {
    try {
      const res = await getFollowed();
      setFollowed(res.data);
    } catch {
      // The list still works without it; follow state just shows as empty.
    }
  }, [getFollowed]);

  const fetchExams = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listExams({
        page,
        limit: 12,
        search,
        category,
        status,
        qualification: profile.qualification,
        dob: profile.dob,
        reservation: profile.reservation,
        eligibleOnly: eligibleOnly ? "true" : "",
      });
      setExams(res.data);
      setStats(res.stats);
      setPagination(res.pagination);
    } catch (err) {
      setError(err.message || "Could not load exams");
    } finally {
      setLoading(false);
    }
  }, [listExams, page, search, category, status, profile, eligibleOnly]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  useEffect(() => {
    fetchFollowed();
  }, [fetchFollowed]);

  const handleProfileChange = (next) => {
    setProfile(next);
    saveProfile(next);
    setPage(1);
    if (!next.qualification && !next.dob) setEligibleOnly(false);
  };

  const handleToggleFollow = async (exam) => {
    try {
      if (followedIds.has(exam._id)) {
        await unfollowExam(exam._id);
        showToast("Removed from your exams");
      } else {
        await followExam(exam._id);
        showToast("Following. Find it under My exams");
      }
      fetchFollowed();
    } catch (err) {
      showToast(err.message || "Could not update", "error");
    }
  };

  const handleStage = async (examId, stage) => {
    try {
      await updateStage(examId, stage);
      setFollowed((prev) => prev.map((f) => (f.exam._id === examId ? { ...f, stage } : f)));
      showToast("Progress saved");
    } catch (err) {
      showToast(err.message || "Could not save progress", "error");
    }
  };

  const openExam = (exam) => navigate(`/jobs/${exam.slug}`);

  const chip = (active) =>
    `shrink-0 whitespace-nowrap text-center text-sm sm:text-xs px-4 sm:px-3 py-2.5 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
      active ? "bg-purple-500/20 border-purple-500/50 text-purple-200" : "border-white/10 text-slate-400 hover:text-white"
    }`;

  return (
    <div className="flex h-screen text-white relative overflow-hidden" style={{ background: "#1e1e2f", height: "100dvh" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col p-3 sm:p-6 min-w-0 overflow-hidden">
        <Navbar onMenuClick={() => setSidebarOpen(true)} />

        <div className="flex-1 rounded-xl flex flex-col overflow-hidden" style={{ background: "#141427" }}>
          {/* Header */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 shrink-0"
            style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
          >
            <div>
              <h1 className="text-xl font-semibold text-purple-400">Job Alerts</h1>
              <p className="text-xs text-slate-500 mt-1">Dates, eligibility and official links for government exams</p>
            </div>
            <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex">
              <button className={chip(tab === "all")} onClick={() => setTab("all")}>
                All exams
              </button>
              <button className={chip(tab === "mine")} onClick={() => setTab("mine")}>
                My exams ({followed.length})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 sm:py-4">
            {tab === "all" && (
              <>
                {/* Summary filters */}
                <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 mb-3 snap-x sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3 sm:mb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {STAT_FILTERS.map((f) => {
                    const active = status === f.key;
                    return (
                      <button
                        key={f.key}
                        onClick={() => {
                          setStatus(active ? "" : f.key);
                          setPage(1);
                        }}
                        aria-pressed={active}
                        className={`shrink-0 snap-start min-w-[132px] sm:min-w-0 text-left rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
                          active ? "border-purple-500/60 bg-purple-500/10" : "border-white/5 hover:border-white/15"
                        }`}
                        style={{ background: active ? undefined : "#1e1e2f" }}
                      >
                        <p className="text-xl sm:text-2xl font-semibold">{stats[f.stat]}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{f.label}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Search + filters */}
                <div className="flex items-center gap-2 sm:gap-3 mb-3">
                  <div className="flex items-center gap-2 bg-[#1e1e2f] px-3 min-h-11 rounded-lg flex-1 min-w-0">
                    <Search size={16} className="text-gray-400" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search exam, post or department"
                      aria-label="Search exams"
                      className="bg-transparent outline-none text-base sm:text-sm w-full py-2 min-w-0"
                    />
                  </div>
                  <button
                    onClick={() => setShowEligibility((s) => !s)}
                    aria-expanded={showEligibility}
                    className={`flex items-center justify-center gap-2 text-sm px-3 min-h-11 shrink-0 rounded-lg border transition-colors ${
                      eligibleOnly || showEligibility
                        ? "border-purple-500/50 text-purple-200 bg-purple-500/10"
                        : "border-white/10 text-slate-300 hover:text-white"
                    }`}
                  >
                    <SlidersHorizontal size={16} />
                    <span className="sm:hidden">Eligibility</span>
                    <span className="hidden sm:inline">Check my eligibility</span>
                  </button>
                </div>

                <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 mb-3 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible sm:mb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <button
                    className={chip(category === "")}
                    onClick={() => {
                      setCategory("");
                      setPage(1);
                    }}
                  >
                    All
                  </button>
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      className={chip(category === c)}
                      onClick={() => {
                        setCategory(category === c ? "" : c);
                        setPage(1);
                      }}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                {showEligibility && (
                  <EligibilityForm
                    profile={profile}
                    onChange={handleProfileChange}
                    eligibleOnly={eligibleOnly}
                    onEligibleOnlyChange={(v) => {
                      setEligibleOnly(v);
                      setPage(1);
                    }}
                  />
                )}

                {/* Results */}
                {loading && exams.length === 0 ? (
                  <div className="flex items-center justify-center py-20">
                    <div
                      className="w-8 h-8 rounded-full border-2 border-transparent animate-spin"
                      style={{ borderTopColor: "#c084fc" }}
                    />
                  </div>
                ) : error ? (
                  <div className="flex flex-col items-center gap-3 py-20 text-center">
                    <p className="text-sm text-red-300">{error}</p>
                    <p className="text-xs text-slate-500">Check that the backend is running on port 5000.</p>
                    <button onClick={fetchExams} className="text-sm px-5 min-h-11 inline-flex items-center justify-center rounded-lg bg-purple-600 hover:bg-purple-500">
                      Try again
                    </button>
                  </div>
                ) : exams.length === 0 ? (
                  <div className="py-20 text-center">
                    <p className="text-slate-300">No exams match these filters.</p>
                    <p className="text-xs text-slate-500 mt-1">Clear a filter, or run `npm run seed:exams` in Backend to add sample data.</p>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {exams.map((exam) => (
                        <ExamCard
                          key={exam._id}
                          exam={exam}
                          isFollowing={followedIds.has(exam._id)}
                          onOpen={openExam}
                          onToggleFollow={handleToggleFollow}
                        />
                      ))}
                    </div>

                    {pagination.totalPages > 1 && (
                      <div className="flex items-center justify-center gap-4 mt-6 text-sm">
                        <button
                          disabled={page <= 1}
                          onClick={() => setPage((p) => p - 1)}
                          className="px-5 min-h-11 rounded-lg border border-white/10 disabled:opacity-40"
                        >
                          Previous
                        </button>
                        <span className="text-slate-400">
                          Page {pagination.currentPage} of {pagination.totalPages}
                        </span>
                        <button
                          disabled={page >= pagination.totalPages}
                          onClick={() => setPage((p) => p + 1)}
                          className="px-5 min-h-11 rounded-lg border border-white/10 disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            {tab === "mine" &&
              (followed.length === 0 ? (
                <div className="py-20 text-center">
                  <p className="text-slate-300">You are not following any exam yet.</p>
                  <p className="text-xs text-slate-500 mt-1">Tap the bookmark on an exam to track it here.</p>
                  <button onClick={() => setTab("all")} className="mt-4 text-sm px-5 min-h-11 inline-flex items-center justify-center rounded-lg bg-purple-600 hover:bg-purple-500">
                    Browse exams
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {followed.map((f) => (
                    <div key={f._id} className="flex flex-col gap-2">
                      <ExamCard exam={f.exam} isFollowing onOpen={openExam} onToggleFollow={handleToggleFollow} />
                      <label className="text-sm sm:text-xs text-slate-400 flex items-center gap-3 sm:gap-2">
                        My progress
                        <select
                          value={f.stage}
                          onChange={(e) => handleStage(f.exam._id, e.target.value)}
                          className="bg-[#1e1e2f] border border-white/10 rounded-lg px-3 min-h-11 sm:min-h-0 sm:px-2 sm:py-1 text-base sm:text-xs text-white outline-none focus:border-purple-500"
                        >
                          {STAGES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  ))}
                </div>
              ))}
          </div>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 text-center sm:text-left px-4 py-3 rounded-lg text-sm shadow-lg z-30 ${
            toast.type === "error" ? "bg-red-500/90" : "bg-purple-600"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
