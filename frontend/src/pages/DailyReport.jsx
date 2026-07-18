import { useCallback, useEffect, useState } from "react";
import api from "../api/client";
import { useVertical } from "../vertical/VerticalContext";

function todayIso() {
  // Business runs in India — match backend's IST-anchored "today".
  const ist = new Date(Date.now() + (5.5 * 60 + new Date().getTimezoneOffset()) * 60000);
  return ist.toISOString().slice(0, 10);
}

function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatCell({ value }) {
  return (
    <td className="px-3 py-3 text-center">
      <span className={`text-sm font-semibold ${value ? "text-slate-800" : "text-slate-300"}`}>
        {value}
      </span>
    </td>
  );
}

function Timeline({ userId, name, date, verticalId, onClose }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setItems(null);
    setError("");
    api
      .get("/daily-report/timeline", {
        params: { user_id: userId, date, vertical_id: verticalId },
      })
      .then((r) => setItems(r.data))
      .catch((e) =>
        setError(e?.response?.data?.detail || "Failed to load timeline")
      );
  }, [userId, date, verticalId]);

  const icons = { activity: "●", comment: "💬", login: "🔑" };

  return (
    <div className="fixed inset-0 bg-black/30 z-40 flex justify-end" onClick={onClose}>
      <div
        className="bg-white w-full max-w-lg h-full overflow-y-auto shadow-xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-semibold text-slate-800">{name}</h2>
            <p className="text-xs text-slate-400">{date}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-sm">
            Close ✕
          </button>
        </div>

        {error && (
          <div className="text-sm text-red-600 bg-red-50 rounded p-2">{error}</div>
        )}
        {!error && items === null && (
          <div className="text-sm text-slate-400">Loading…</div>
        )}
        {!error && items && items.length === 0 && (
          <div className="text-sm text-slate-400">No activity on this day.</div>
        )}
        <div className="space-y-2">
          {items?.map((it, i) => (
            <div
              key={i}
              className="flex items-start gap-2 border border-slate-100 rounded-lg px-3 py-2 text-sm"
            >
              <span className="text-xs mt-0.5">{icons[it.type] || "•"}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-700">
                    {it.lead_name || (it.type === "login" ? "Logged in" : it.action)}
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {fmtTime(it.at)}
                  </span>
                </div>
                {it.detail && (
                  <div className="text-xs text-slate-500 truncate">{it.detail}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function DailyReport() {
  const { currentId, current } = useVertical();
  const [date, setDate] = useState(todayIso());
  const [report, setReport] = useState(null);
  const [selected, setSelected] = useState(null); // {id, name}
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!currentId) return;
    setLoading(true);
    try {
      const { data } = await api.get("/daily-report/summary", {
        params: { vertical_id: currentId, date },
      });
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [currentId, date]);

  useEffect(() => {
    load();
  }, [load]);

  function downloadCSV() {
    if (!report) return;
    const cols = [
      ["Member", (m) => m.name],
      ["Logins", (m) => m.login_count],
      ["First login", (m) => (m.first_login ? fmtTime(m.first_login) : "")],
      ["Last login", (m) => (m.last_login ? fmtTime(m.last_login) : "")],
      ["New leads", (m) => m.leads_created],
      ["Stage moves", (m) => m.stage_changes],
      ["Reassigned", (m) => m.leads_assigned],
      ["Follow-ups set", (m) => m.follow_ups_set],
      ["Comments", (m) => m.comments_added],
      ["Leads touched", (m) => m.leads_touched],
      ["Total actions", (m) => m.total_actions],
    ];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      cols.map((c) => c[0]).join(","),
      ...report.members.map((m) => cols.map((c) => esc(c[1](m))).join(",")),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daily-report-${current?.slug || "vertical"}-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Daily Report</h1>
          <p className="text-sm text-slate-500">
            {current?.name} · what the team did on a given day
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            max={todayIso()}
            onChange={(e) => setDate(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm bg-white"
          />
          <button
            onClick={downloadCSV}
            disabled={!report || report.members.length === 0}
            className="bg-indigo-600 text-white rounded-lg px-3 py-2 text-sm font-medium hover:bg-indigo-700 disabled:opacity-40 flex items-center gap-1.5"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            CSV
          </button>
        </div>
      </div>

      {loading && !report && <div className="text-slate-400">Loading…</div>}

      {report && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-3 py-3 text-center">Logins</th>
                <th className="px-3 py-3 text-center">First login</th>
                <th className="px-3 py-3 text-center">Last login</th>
                <th className="px-3 py-3 text-center">New leads</th>
                <th className="px-3 py-3 text-center">Stage moves</th>
                <th className="px-3 py-3 text-center">Reassigned</th>
                <th className="px-3 py-3 text-center">Follow-ups set</th>
                <th className="px-3 py-3 text-center">Comments</th>
                <th className="px-3 py-3 text-center">Leads touched</th>
                <th className="px-3 py-3 text-center">Total actions</th>
              </tr>
            </thead>
            <tbody>
              {report.members.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => setSelected({ id: m.id, name: m.name })}
                  className="border-t border-slate-100 hover:bg-indigo-50/50 cursor-pointer"
                >
                  <td className="px-4 py-3 font-medium text-slate-800">{m.name}</td>
                  <td className="px-3 py-3 text-center">
                    {m.login_count > 0 ? (
                      <span className="text-xs bg-green-50 text-green-700 rounded-full px-2 py-0.5">
                        {m.login_count}
                      </span>
                    ) : (
                      <span className="text-xs bg-red-50 text-red-500 rounded-full px-2 py-0.5">
                        none
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center text-xs text-slate-500">
                    {m.first_login ? fmtTime(m.first_login) : "—"}
                  </td>
                  <td className="px-3 py-3 text-center text-xs text-slate-500">
                    {m.last_login ? fmtTime(m.last_login) : "—"}
                  </td>
                  <StatCell value={m.leads_created} />
                  <StatCell value={m.stage_changes} />
                  <StatCell value={m.leads_assigned} />
                  <StatCell value={m.follow_ups_set} />
                  <StatCell value={m.comments_added} />
                  <StatCell value={m.leads_touched} />
                  <td className="px-3 py-3 text-center">
                    <span className="text-sm font-bold text-indigo-700">
                      {m.total_actions}
                    </span>
                  </td>
                </tr>
              ))}
              {report.members.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-400">
                    No team members in this vertical.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-400 mt-3">
        Click a row to see that member's full timeline for the day.
      </p>

      {selected && (
        <Timeline
          userId={selected.id}
          name={selected.name}
          date={date}
          verticalId={currentId}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
