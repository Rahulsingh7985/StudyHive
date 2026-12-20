import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, RefreshCw } from "lucide-react";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import DraftReviewForm from "../components/jobs/DraftReviewForm";
import { useIngest } from "../hooks/useIngest";
import { TIMELINE, formatDate } from "../utils/exams";

const FIELD_LABEL = Object.fromEntries(TIMELINE.map((m) => [m.key, m.label]));
const KIND_LABEL = { notification: "Notification", admit_card: "Admit card", answer_key: "Answer key", result: "Result" };

const timeAgo = (iso) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  return `${Math.round(mins / 1440)} d ago`;
};

export default function AdminIngest() {
  const api = useIngest();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sources, setSources] = useState([]);
  const [running, setRunning] = useState(false);
  const [drafts, setDrafts] = useState([]);
  const [changed, setChanged] = useState([]);
  const [tab, setTab] = useState("drafts");
  const [openId, setOpenId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [forbidden, setForbidden] = useState(false);
  const [toast, setToast] = useState(null);
  const wasRunning = useRef(false);
  const [showSources, setShowSources] = useState(false); // phones only; always open on wider screens

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(async () => {
    try {
      const [s, d, c] = await Promise.all([api.getSources(), api.getDrafts("pending"), api.getChanged()]);
      setSources(s.data);
      setRunning(s.running);
      setDrafts(d.data);
      setChanged(c.data);
      setError(null);
    } catch (err) {
      if (err.status === 403) setForbidden(true);
      else setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  // While a fetch is running, check progress every 3 seconds.
  useEffect(() => {
    if (!running) {
      if (wasRunning.current) {
        wasRunning.current = false;
        showToast("Fetching finished");
        load();
      }
      return;
    }
    wasRunning.current = true;
    const t = setInterval(async () => {
      try {
        const s = await api.getSources();
        setSources(s.data);
        setRunning(s.running);
      } catch {
        // keep polling; transient errors are fine
      }
    }, 3000);
    return () => clearInterval(t);
  }, [running, api, load]);

  const startFetch = async (sourceId) => {
    try {
      await api.runFetch(sourceId);
      setRunning(true);
      showToast("Fetching from official websites…");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const approve = async (draft, body) => {
    setSaving(true);
    try {
      await api.approveDraft(draft._id, body);
      setDrafts((p) => p.filter((d) => d._id !== draft._id));
      setOpenId(null);
      showToast("Published. Students can see it now");
      api.getSources().then((s) => setSources(s.data));
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const reject = async (draft) => {
    try {
      await api.rejectDraft(draft._id);
      setDrafts((p) => p.filter((d) => d._id !== draft._id));
      showToast("Dismissed");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const restore = async () => {
    try {
      const res = await api.restoreDrafts();
      showToast(res.count > 0 ? `${res.count} job notices brought back` : "Nothing to bring back");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const dismissMany = async (mode) => {
    const text =
      mode === "all"
        ? "Dismiss everything waiting for review? These notices will not come back."
        : "Dismiss all results, admit cards and answer keys? Only new job notifications will stay.";
    if (!window.confirm(text)) return;
    try {
      const res = await api.dismissDrafts(mode);
      showToast(`${res.count} dismissed`);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const dismiss = async (exam, verified) => {
    try {
      await api.dismissChanged(exam._id, verified);
      setChanged((p) => p.filter((e) => e._id !== exam._id));
      showToast("Marked as reviewed");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const chip = (active) =>
    `text-sm sm:text-xs px-4 sm:px-3 py-2.5 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-full border transition-colors ${
      active ? "bg-purple-500/20 border-purple-500/50 text-purple-200" : "border-white/10 text-slate-400 hover:text-white"
    }`;

  return (
    <div className="flex h-screen text-white relative overflow-hidden" style={{ background: "#1e1e2f", height: "100dvh" }}>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col p-3 sm:p-6 min-w-0 overflow-hidden">
        <Navbar onMenuClick={() => setSidebarOpen(true)} />

        <div className="flex-1 rounded-xl flex flex-col overflow-hidden" style={{ background: "#141427" }}>
          <div
            className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 shrink-0"
            style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
          >
            <div>
              <h1 className="text-xl font-semibold text-purple-400">Fetched notices</h1>
              <p className="text-xs text-slate-500 mt-1">
                New notices from official websites wait here until you check and publish them
              </p>
            </div>
            <button
              onClick={() => startFetch()}
              disabled={running || forbidden}
              className="flex items-center justify-center gap-2 text-sm px-4 min-h-11 w-full sm:w-auto rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50"
            >
              <RefreshCw size={15} className={running ? "animate-spin" : ""} />
              {running ? "Fetching…" : "Fetch latest now"}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 sm:py-4">
            {loading ? (
              <div className="flex justify-center py-20">
                <div className="w-8 h-8 rounded-full border-2 border-transparent animate-spin" style={{ borderTopColor: "#c084fc" }} />
              </div>
            ) : forbidden ? (
              <div className="py-20 text-center">
                <p className="text-slate-200">Only admins can open this page.</p>
                <p className="text-xs text-slate-500 mt-1">
                  Add your login email to ADMIN_EMAILS in Backend/.env and restart the server.
                </p>
                <Link to="/jobs" className="inline-block mt-4 text-sm px-5 min-h-11 inline-flex items-center justify-center rounded-lg bg-purple-600 hover:bg-purple-500">
                  Back to Job Alerts
                </Link>
              </div>
            ) : error ? (
              <div className="py-20 text-center">
                <p className="text-sm text-red-300">{error}</p>
                <button onClick={load} className="mt-4 text-sm px-5 min-h-11 inline-flex items-center justify-center rounded-lg bg-purple-600 hover:bg-purple-500">
                  Try again
                </button>
              </div>
            ) : (
              <>
                {/* Sources: one summary line on phones, full cards on wider screens */}
                <button
                  onClick={() => setShowSources((v) => !v)}
                  aria-expanded={showSources}
                  className="md:hidden w-full flex items-center justify-between gap-3 min-h-11 px-4 mb-3 rounded-xl text-left text-sm"
                  style={{ background: "#1e1e2f" }}
                >
                  <span>
                    {sources.length} websites
                    <span className="text-slate-400">
                      {" · "}
                      {sources.reduce((n, x) => n + x.pending, 0)} new
                      {sources.some((x) => x.lastRun?.error) ? ` · ${sources.filter((x) => x.lastRun?.error).length} failed` : ""}
                    </span>
                  </span>
                  <span className="text-purple-300 text-xs">{showSources ? "Hide" : "Show"}</span>
                </button>
                <div className={`${showSources ? "grid" : "hidden"} md:grid gap-3 sm:grid-cols-2 xl:grid-cols-4 mb-5 md:mb-6`}>
                  {sources.map((s) => (
                    <div key={s.id} className="rounded-xl p-3" style={{ background: "#1e1e2f" }}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium">{s.name}</p>
                        {s.pending > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200">{s.pending} new</span>}
                      </div>
                      {!s.lastRun ? (
                        <p className="text-xs text-slate-500 mt-2">Not fetched yet</p>
                      ) : s.lastRun.error ? (
                        <p className="text-xs text-red-300 mt-2">Failed {timeAgo(s.lastRun.at)}: {s.lastRun.error}</p>
                      ) : (
                        <p className="text-xs text-slate-500 mt-2">
                          {timeAgo(s.lastRun.at)}: {s.lastRun.found} jobs on the page,{" "}
                          {s.lastRun.created > 0 ? `${s.lastRun.created} new` : "none new"}
                        </p>
                      )}
                      <button
                        disabled={running}
                        onClick={() => startFetch(s.id)}
                        className="text-sm sm:text-xs text-purple-300 hover:text-purple-200 mt-1 sm:mt-2 min-h-11 sm:min-h-0 disabled:opacity-40"
                      >
                        Fetch this one
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 mb-4">
                  <button className={chip(tab === "drafts")} onClick={() => setTab("drafts")}>
                    To review ({drafts.length})
                  </button>
                  <button className={chip(tab === "changed")} onClick={() => setTab("changed")}>
                    Source page changed ({changed.length})
                  </button>
                </div>

                {tab === "drafts" && drafts.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-3 mb-3">
                    <p className="text-xs text-slate-500">Clean up the old ones:</p>
                    <button
                      onClick={() => dismissMany("not_jobs")}
                      className="text-sm sm:text-xs px-3 min-h-11 sm:min-h-0 sm:py-1.5 rounded-lg border border-white/15 text-slate-300 hover:text-white"
                    >
                      Dismiss results, admit cards and answer keys
                    </button>
                    <button
                      onClick={() => dismissMany("all")}
                      className="text-sm sm:text-xs px-3 min-h-11 sm:min-h-0 sm:py-1.5 rounded-lg border border-red-400/30 text-red-300 hover:text-red-200"
                    >
                      Dismiss all
                    </button>
                  </div>
                )}

                {tab === "drafts" &&
                  (drafts.length === 0 ? (
                    <div className="py-16 text-center">
                      <p className="text-slate-300">Nothing to review.</p>
                      <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                        Notices you already dismissed or published do not come back when you fetch again. If you
                        cleared the list by mistake, you can bring the job notices back.
                      </p>
                      <button
                        onClick={restore}
                        className="mt-4 text-sm px-5 min-h-11 inline-flex items-center justify-center rounded-lg bg-purple-600 hover:bg-purple-500"
                      >
                        Bring back dismissed jobs
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {drafts.map((d) => (
                        <article key={d._id} className="rounded-xl p-3 sm:p-4" style={{ background: "#1e1e2f" }}>
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-white">{d.title}</p>
                              <p className="text-xs text-slate-500 mt-1">
                                {d.sourceName} · {KIND_LABEL[d.kind]} · {d.category} · found {timeAgo(d.createdAt)}
                              </p>
                              {d.detectedDates?.length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-2">
                                  {d.detectedDates.map((dt, i) => (
                                    <span key={i} className="text-xs px-2 py-1 rounded-md bg-white/5 text-slate-300">
                                      {FIELD_LABEL[dt.field] || "Date"}: {formatDate(dt.date)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:items-center shrink-0">
                              <button
                                onClick={() => setOpenId(openId === d._id ? null : d._id)}
                                className="col-span-2 sm:col-span-1 sm:order-2 text-sm sm:text-xs px-3 min-h-11 sm:min-h-0 sm:py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500"
                              >
                                {openId === d._id ? "Close" : "Review"}
                              </button>
                              <a
                                href={d.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="sm:order-1 flex items-center justify-center gap-1 text-sm sm:text-xs text-purple-300 hover:text-purple-200 px-2 min-h-11 sm:min-h-0 sm:py-1.5 rounded-lg border border-white/10 sm:border-0"
                              >
                                Open notice <ExternalLink size={13} />
                              </a>
                              <button
                                onClick={() => reject(d)}
                                className="sm:order-3 text-sm sm:text-xs px-3 min-h-11 sm:min-h-0 sm:py-1.5 rounded-lg border border-white/15 text-slate-300 hover:text-white"
                              >
                                Not an exam
                              </button>
                            </div>
                          </div>

                          {openId === d._id && (
                            <DraftReviewForm
                              draft={d}
                              saving={saving}
                              onEnrich={(refresh) => api.enrichDraft(d._id, refresh)}
                              onCancel={() => setOpenId(null)}
                              onSubmit={(body) => approve(d, body)}
                            />
                          )}
                        </article>
                      ))}
                    </div>
                  ))}

                {tab === "changed" &&
                  (changed.length === 0 ? (
                    <div className="py-16 text-center">
                      <p className="text-slate-300">No published exam has a changed source page.</p>
                      <p className="text-xs text-slate-500 mt-1">This check runs after each fetch, using each exam's source page.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {changed.map((e) => (
                        <article key={e._id} className="rounded-xl p-4 flex flex-wrap items-center justify-between gap-3" style={{ background: "#1e1e2f" }}>
                          <div>
                            <p className="text-sm font-medium">{e.shortName || e.name}</p>
                            <p className="text-xs text-slate-500 mt-1">Page changed {timeAgo(e.sourceChangedAt)}. Re-check the dates.</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-purple-300 px-2 py-1.5">
                              Open source <ExternalLink size={13} />
                            </a>
                            <button onClick={() => dismiss(e, true)} className="text-sm sm:text-xs px-3 min-h-11 sm:min-h-0 sm:py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500">
                              Dates are still correct
                            </button>
                            <button onClick={() => dismiss(e, false)} className="text-sm sm:text-xs px-3 min-h-11 sm:min-h-0 sm:py-1.5 rounded-lg border border-white/15 text-slate-300">
                              Dismiss
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ))}
              </>
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div role="status" className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 text-center sm:text-left px-4 py-3 rounded-lg text-sm shadow-lg z-30 ${toast.type === "error" ? "bg-red-500/90" : "bg-purple-600"}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
