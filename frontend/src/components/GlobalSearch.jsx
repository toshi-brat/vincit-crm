import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useVertical } from "../vertical/VerticalContext";

export default function GlobalSearch({ compact }) {
  const navigate = useNavigate();
  const { verticals, currentId, setCurrent } = useVertical();
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setResults([]);
      return;
    }
    setBusy(true);
    const t = setTimeout(() => {
      api
        .get("/search", { params: { q: query } })
        .then((r) => setResults(r.data))
        .finally(() => setBusy(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  function verticalOf(id) {
    return verticals.find((v) => v.id === id);
  }

  function pick(lead) {
    setOpen(false);
    setQ("");
    if (lead.vertical_id !== currentId) setCurrent(lead.vertical_id);
    navigate(`/leads?open=${lead.id}`);
  }

  return (
    <div ref={boxRef} className={`relative ${compact ? "" : "w-full"}`}>
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 21l-4.3-4.3m1.8-4.7a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z"
          />
        </svg>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder="Search any lead… (name or phone)"
          className={`border rounded-lg pl-8 pr-3 py-2 text-sm ${
            compact
              ? "w-40 sm:w-56 bg-white/10 border-white/10 text-white placeholder-slate-400 focus:bg-white focus:text-slate-800 focus:placeholder-slate-400"
              : "w-full"
          }`}
        />
      </div>

      {open && q.trim().length >= 2 && (
        <div className="absolute z-30 mt-1 w-80 max-w-[90vw] right-0 sm:right-auto sm:left-0 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden">
          {busy ? (
            <div className="p-3 text-sm text-slate-400">Searching…</div>
          ) : results.length === 0 ? (
            <div className="p-3 text-sm text-slate-400">No matches.</div>
          ) : (
            <ul className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {results.map((l) => {
                const v = verticalOf(l.vertical_id);
                return (
                  <li key={l.id}>
                    <button
                      onClick={() => pick(l)}
                      className="w-full text-left px-3 py-2.5 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-800 truncate">
                          {l.name}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {l.phone}
                          {l.phone && l.email ? " · " : ""}
                          {l.email}
                        </div>
                      </div>
                      {v && (
                        <span
                          className="text-[10px] font-medium rounded-full px-2 py-0.5 shrink-0"
                          style={{
                            backgroundColor: `${v.color}1f`,
                            color: v.color,
                          }}
                        >
                          {v.name}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
