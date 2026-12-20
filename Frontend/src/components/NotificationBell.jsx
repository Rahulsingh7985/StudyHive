import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { useNotifications } from "../hooks/useNotifications";

const timeAgo = (iso) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  return `${Math.round(mins / 1440)} d ago`;
};

const DOT = {
  deadline: "bg-red-400",
  exam_soon: "bg-amber-300",
  admit_card: "bg-amber-300",
  result: "bg-purple-400",
  dates_changed: "bg-sky-400",
};

export default function NotificationBell() {
  const navigate = useNavigate();
  const { enabled, items, unread, failed, refresh, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Not logged in: keep the plain icon the navbar always had.
  if (!enabled) return <Bell className="text-gray-400" />;

  const toggle = () => {
    if (!open) refresh();
    setOpen((o) => !o);
  };

  const openItem = (n) => {
    if (!n.readAt) markRead(n._id);
    setOpen(false);
    navigate(`/jobs/${n.examSlug}`);
  };

  return (
    <div className="relative" ref={box}>
      <button
        onClick={toggle}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="true"
        className="relative text-gray-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 rounded"
      >
        <Bell />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-purple-600 text-white text-[10px] leading-[18px] text-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-3 w-80 max-w-[90vw] rounded-xl shadow-xl z-40 overflow-hidden"
          style={{ background: "#1e1e2f", border: "1px solid rgba(255,255,255,0.08)" }}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <p className="text-sm font-medium text-white">Notifications</p>
            {unread > 0 && (
              <button onClick={markAllRead} className="text-xs text-purple-300 hover:text-purple-200">
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm text-slate-300">{failed ? "Could not load notifications." : "No notifications yet."}</p>
                {!failed && (
                  <p className="text-xs text-slate-500 mt-1">
                    Follow an exam in Job Alerts and we will remind you before the last date.
                  </p>
                )}
              </div>
            ) : (
              <ul>
                {items.map((n) => (
                  <li key={n._id}>
                    <button
                      role="menuitem"
                      onClick={() => openItem(n)}
                      className="w-full text-left flex gap-3 px-4 py-3 hover:bg-white/5 border-b border-white/5 last:border-0"
                    >
                      <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.readAt ? "bg-transparent" : DOT[n.type] || "bg-purple-400"}`} />
                      <span className="min-w-0">
                        <span className={`block text-sm ${n.readAt ? "text-slate-400" : "text-white font-medium"}`}>{n.title}</span>
                        <span className="block text-xs text-slate-500 mt-0.5">{n.body}</span>
                        <span className="block text-[11px] text-slate-600 mt-1">{timeAgo(n.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
