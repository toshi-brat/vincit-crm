import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useVertical } from "../vertical/VerticalContext";

const POLL_MS = 30000;

function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const ICONS = {
  lead_assigned: "🎯",
  stage_changed: "↕️",
  comment: "💬",
};

export default function NotificationBell({ compact, panelAlign = "right" }) {
  const navigate = useNavigate();
  const { currentId, setCurrent } = useVertical();
  const [summary, setSummary] = useState({ unread: 0, overdue: 0, due_today: 0 });
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  const loadSummary = useCallback(() => {
    api.get("/notifications/summary").then((r) => setSummary(r.data));
  }, []);

  useEffect(() => {
    loadSummary();
    const t = setInterval(loadSummary, POLL_MS);
    return () => clearInterval(t);
  }, [loadSummary]);

  useEffect(() => {
    function onClickOutside(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function toggleOpen() {
    setOpen((v) => {
      const next = !v;
      if (next) api.get("/notifications").then((r) => setItems(r.data));
      return next;
    });
  }

  async function markAllRead() {
    await api.post("/notifications/read-all");
    setItems((prev) => prev?.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() })));
    loadSummary();
  }

  async function pick(n) {
    if (!n.read_at) await api.post(`/notifications/${n.id}/read`);
    setOpen(false);
    loadSummary();
    if (n.lead_id) {
      if (n.lead_vertical_id && n.lead_vertical_id !== currentId) {
        setCurrent(n.lead_vertical_id);
      }
      navigate(`/leads?open=${n.lead_id}`);
    }
  }

  const badgeCount = summary.unread + summary.overdue + summary.due_today;

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={toggleOpen}
        title="Notifications"
        className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition ${
          compact
            ? "text-slate-300 hover:bg-white/10"
            : "text-slate-400 hover:bg-slate-100"
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.7}
          stroke="currentColor"
          className="w-5 h-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
          />
        </svg>
        {badgeCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
            {badgeCount > 9 ? "9+" : badgeCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute z-30 mt-2 w-80 max-w-[90vw] bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden ${
            panelAlign === "left" ? "left-0" : "right-0"
          }`}
        >
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100">
            <span className="text-sm font-semibold text-slate-700">
              Notifications
            </span>
            {summary.unread > 0 && (
              <button
                onClick={markAllRead}
                className="text-xs text-indigo-600 hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          {(summary.overdue > 0 || summary.due_today > 0) && (
            <button
              onClick={() => {
                setOpen(false);
                navigate("/my-day");
              }}
              className="w-full text-left px-3 py-2.5 bg-amber-50 hover:bg-amber-100 border-b border-amber-100 text-xs text-amber-800"
            >
              <span className="font-semibold">
                {summary.overdue > 0 && `${summary.overdue} overdue`}
                {summary.overdue > 0 && summary.due_today > 0 && " · "}
                {summary.due_today > 0 && `${summary.due_today} due today`}
              </span>{" "}
              — go to My Day →
            </button>
          )}

          {items === null ? (
            <div className="p-4 text-sm text-slate-400">Loading…</div>
          ) : items.length === 0 ? (
            <div className="p-4 text-sm text-slate-400">
              No notifications yet.
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => pick(n)}
                    className={`w-full text-left px-3 py-2.5 hover:bg-slate-50 flex gap-2 ${
                      !n.read_at ? "bg-indigo-50/40" : ""
                    }`}
                  >
                    <span className="text-base leading-none mt-0.5">
                      {ICONS[n.type] || "🔔"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-slate-800 truncate">
                        {n.title}
                      </div>
                      {n.body && (
                        <div className="text-xs text-slate-500 truncate">
                          {n.body}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {timeAgo(n.created_at)}
                      </div>
                    </div>
                    {!n.read_at && (
                      <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0 mt-1.5" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
