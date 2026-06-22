import { useEffect, useMemo, useState } from "react";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import StageManager from "../components/StageManager";
import LeadDrawer from "../components/LeadDrawer";

export default function Pipeline() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [stages, setStages] = useState([]);
  const [leads, setLeads] = useState([]);
  const [manageOpen, setManageOpen] = useState(false);
  const [openLeadId, setOpenLeadId] = useState(null);

  async function load() {
    const [s, l] = await Promise.all([api.get("/stages"), api.get("/leads")]);
    setStages(s.data);
    setLeads(l.data);
  }

  useEffect(() => {
    load();
  }, []);

  const byStage = useMemo(() => {
    const map = Object.fromEntries(stages.map((s) => [s.id, []]));
    for (const l of leads) {
      if (map[l.stage_id]) map[l.stage_id].push(l);
    }
    return map;
  }, [stages, leads]);

  async function onDragEnd(result) {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    const toStage = Number(destination.droppableId);
    const fromStage = Number(source.droppableId);
    if (toStage === fromStage) return;

    const leadId = Number(draggableId);
    // optimistic update
    setLeads((ls) =>
      ls.map((l) => (l.id === leadId ? { ...l, stage_id: toStage } : l))
    );
    try {
      await api.patch(`/leads/${leadId}`, { stage_id: toStage });
    } catch {
      // revert on failure
      setLeads((ls) =>
        ls.map((l) => (l.id === leadId ? { ...l, stage_id: fromStage } : l))
      );
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-800">Pipeline</h1>
        {isAdmin && (
          <button
            onClick={() => setManageOpen((v) => !v)}
            className="text-sm text-indigo-600 hover:text-indigo-800"
          >
            {manageOpen ? "Close stage editor" : "Manage stages"}
          </button>
        )}
      </div>

      {manageOpen && isAdmin && (
        <StageManager
          stages={stages}
          onChange={async () => {
            await load();
          }}
        />
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((s) => (
            <Droppable droppableId={String(s.id)} key={s.id}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={`w-72 shrink-0 rounded-xl p-2 ${
                    snapshot.isDraggingOver ? "bg-indigo-50" : "bg-gray-100"
                  }`}
                >
                  <div className="flex items-center justify-between px-2 py-1 mb-2">
                    <span className="flex items-center gap-2 font-medium text-sm text-gray-700">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.name}
                    </span>
                    <span className="text-xs text-gray-400">
                      {byStage[s.id]?.length || 0}
                    </span>
                  </div>

                  {byStage[s.id]?.map((l, idx) => (
                    <Draggable
                      draggableId={String(l.id)}
                      index={idx}
                      key={l.id}
                    >
                      {(p, snap) => (
                        <div
                          ref={p.innerRef}
                          {...p.draggableProps}
                          {...p.dragHandleProps}
                          onClick={() => setOpenLeadId(l.id)}
                          className={`bg-white rounded-lg shadow-sm border p-3 mb-2 cursor-pointer ${
                            snap.isDragging ? "ring-2 ring-indigo-400" : ""
                          }`}
                        >
                          <div className="font-medium text-sm text-gray-800">
                            {l.name}
                          </div>
                          {l.company && (
                            <div className="text-xs text-gray-500">
                              {l.company}
                            </div>
                          )}
                          <div className="flex items-center justify-between mt-2">
                            {l.source && (
                              <span className="text-[10px] uppercase tracking-wide text-gray-400">
                                {l.source}
                              </span>
                            )}
                            {l.assignee && (
                              <span className="text-[10px] bg-gray-100 text-gray-600 rounded-full px-2 py-0.5">
                                {l.assignee.name}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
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
