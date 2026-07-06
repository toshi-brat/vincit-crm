import { useEffect, useMemo, useState } from "react";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useVertical } from "../vertical/VerticalContext";
import StageManager from "../components/StageManager";
import LeadDrawer from "../components/LeadDrawer";
import ContactIcons from "../components/ContactIcons";

function initials(name = "") {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function Pipeline() {
  const { user } = useAuth();
  const { currentId, current } = useVertical();
  const isAdmin = user?.role === "admin";

  const [stages, setStages] = useState([]);
  const [leads, setLeads] = useState([]);
  const [manageOpen, setManageOpen] = useState(false);
  const [openLeadId, setOpenLeadId] = useState(null);
  const [query, setQuery] = useState("");

  async function load() {
    if (!currentId) return;
    const [s, l] = await Promise.all([api.get("/stages"), api.get("/leads")]);
    setStages(s.data);
    setLeads(l.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  // Search by name or phone (also email/company for convenience)
  const filteredLeads = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return leads;
    const digits = q.replace(/\D/g, "");
    return leads.filter((l) => {
      const phone = (l.phone || "") + (l.alt_phone || "");
      const phoneDigits = phone.replace(/\D/g, "");
      return (
        l.name?.toLowerCase().includes(q) ||
        l.email?.toLowerCase().includes(q) ||
        l.company?.toLowerCase().includes(q) ||
        (digits && phoneDigits.includes(digits))
      );
    });
  }, [leads, query]);

  const byStage = useMemo(() => {
    const map = Object.fromEntries(stages.map((s) => [s.id, []]));
    for (const l of filteredLeads) {
      if (map[l.stage_id]) map[l.stage_id].push(l);
    }
    return map;
  }, [stages, filteredLeads]);

  const matchCount = filteredLeads.length;

  // Shared by drag-drop, arrows, and the per-card dropdown
  async function moveLead(leadId, toStage, fromStage) {
    if (toStage === fromStage) return;
    setLeads((ls) =>
      ls.map((l) => (l.id === leadId ? { ...l, stage_id: toStage } : l))
    );
    try {
      await api.patch(`/leads/${leadId}`, { stage_id: toStage });
    } catch {
      setLeads((ls) =>
        ls.map((l) => (l.id === leadId ? { ...l, stage_id: fromStage } : l))
      );
    }
  }

  function onDragEnd(result) {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    moveLead(
      Number(draggableId),
      Number(destination.droppableId),
      Number(source.droppableId)
    );
  }

  function stageIndex(stageId) {
    return stages.findIndex((s) => s.id === stageId);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Pipeline</h1>
          <p className="text-sm text-slate-500">
            {current?.name} ·{" "}
            {query.trim()
              ? `${matchCount} of ${leads.length} match`
              : `${leads.length} leads`}{" "}
            · drag cards or use ‹ › to move stages
          </p>
        </div>
        <div className="flex items-center gap-3">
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
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or phone…"
              className="w-56 sm:w-64 border border-slate-200 rounded-lg pl-8 pr-8 py-2 text-sm"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                title="Clear"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-sm"
              >
                ×
              </button>
            )}
          </div>
          {isAdmin && (
            <button
              onClick={() => setManageOpen((v) => !v)}
              className="text-sm text-indigo-600 hover:text-indigo-800 font-medium whitespace-nowrap"
            >
              {manageOpen ? "Close stage editor" : "Manage stages"}
            </button>
          )}
        </div>
      </div>

      {manageOpen && isAdmin && (
        <StageManager stages={stages} onChange={load} />
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4 items-start">
          {stages.map((s, si) => (
            <div
              key={s.id}
              className="w-80 shrink-0 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden"
              style={{ borderTop: `4px solid ${s.color}` }}
            >
              {/* Column header */}
              <div className="px-4 py-3 flex items-center justify-between border-b border-slate-100">
                <span className="flex items-center gap-2 font-semibold text-sm text-slate-700">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.name}
                  {(s.is_won || s.is_lost) && (
                    <span
                      className={`text-[9px] uppercase tracking-wide rounded px-1 py-0.5 ${
                        s.is_won
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-600"
                      }`}
                    >
                      {s.is_won ? "won" : "lost"}
                    </span>
                  )}
                </span>
                <span
                  className="text-xs font-semibold rounded-full px-2 py-0.5"
                  style={{ backgroundColor: `${s.color}1f`, color: s.color }}
                >
                  {byStage[s.id]?.length || 0}
                </span>
              </div>

              <Droppable droppableId={String(s.id)}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`p-2 min-h-[140px] max-h-[65vh] overflow-y-auto transition ${
                      snapshot.isDraggingOver ? "bg-amber-50/70" : "bg-slate-50/60"
                    }`}
                  >
                    {byStage[s.id]?.map((l, idx) => (
                      <Draggable draggableId={String(l.id)} index={idx} key={l.id}>
                        {(p, snap) => (
                          <div
                            ref={p.innerRef}
                            {...p.draggableProps}
                            {...p.dragHandleProps}
                            onClick={() => {
                              if (!snap.isDragging) setOpenLeadId(l.id);
                            }}
                            className={`group bg-white rounded-xl border border-slate-200/80 shadow-sm p-3 mb-2 cursor-pointer hover:shadow-md hover:border-slate-300 transition ${
                              snap.isDragging
                                ? "ring-2 ring-[#C9A227] shadow-lg rotate-1"
                                : ""
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-sm text-slate-800 group-hover:text-indigo-700 text-left leading-tight">
                                {l.name}
                              </span>
                              {l.assignee && (
                                <span
                                  title={l.assignee.name}
                                  className="w-6 h-6 rounded-full bg-slate-800 text-white text-[9px] font-semibold flex items-center justify-center shrink-0"
                                >
                                  {initials(l.assignee.name)}
                                </span>
                              )}
                            </div>

                            {(l.phone || l.company) && (
                              <div className="flex items-center justify-between gap-2 mt-1">
                                <div className="text-xs text-slate-500 truncate">
                                  {l.phone}
                                  {l.phone && l.company ? " · " : ""}
                                  {l.company}
                                </div>
                                <ContactIcons
                                  phone={l.phone}
                                  email={l.email}
                                  message={`Hi ${l.name}, `}
                                />
                              </div>
                            )}

                            {l.product && (
                              <span className="inline-block mt-1.5 text-[10px] bg-gradient-to-r from-[#E9C767]/25 to-[#C9A227]/25 text-[#8a6d14] border border-[#C9A227]/30 rounded-full px-2 py-0.5 font-medium">
                                {l.product.name}
                              </span>
                            )}

                            {/* Footer: source + move controls */}
                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                              <span className="text-[10px] uppercase tracking-wide text-slate-400">
                                {l.source || ""}
                              </span>
                              <div
                                className="flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  title="Previous stage"
                                  disabled={si === 0}
                                  onClick={() =>
                                    moveLead(l.id, stages[si - 1].id, s.id)
                                  }
                                  className="w-6 h-6 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 text-sm leading-none"
                                >
                                  ‹
                                </button>
                                <select
                                  title="Move to stage"
                                  value={s.id}
                                  onChange={(e) =>
                                    moveLead(l.id, Number(e.target.value), s.id)
                                  }
                                  className="text-[10px] border border-slate-200 rounded-md px-1 py-0.5 text-slate-500 bg-white max-w-[90px]"
                                >
                                  {stages.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      {st.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  title="Next stage"
                                  disabled={si === stages.length - 1}
                                  onClick={() =>
                                    moveLead(l.id, stages[si + 1].id, s.id)
                                  }
                                  className="w-6 h-6 rounded-md text-slate-400 hover:bg-[#C9A227]/15 hover:text-[#8a6d14] disabled:opacity-25 text-sm leading-none font-bold"
                                >
                                  ›
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                    {(byStage[s.id]?.length || 0) === 0 && (
                      <div className="text-center text-xs text-slate-300 py-8 select-none">
                        Drop leads here
                      </div>
                    )}
                  </div>
                )}
              </Droppable>
            </div>
          ))}
        </div>
      </DragDropContext>

      {openLeadId && (
        <LeadDrawer
          leadId={openLeadId}
          onClose={() => setOpenLeadId(null)}
          onUpdated={load}
        />
      )}
    </div>
  );
}
