import { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useVertical } from "../vertical/VerticalContext";
import LeadDrawer from "../components/LeadDrawer";

const emptyLead = {
  name: "",
  email: "",
  phone: "",
  alt_phone: "",
  company: "",
  source: "",
  location: "",
  neet_score: "",
  neet_exam_year: "",
  preferred_countries: "",
  budget: "",
  assigned_to: "",
};

export default function Leads() {
  const { user } = useAuth();
  const { currentId } = useVertical();
  const isAdmin = user?.role === "admin";

  const [leads, setLeads] = useState([]);
  const [stages, setStages] = useState([]);
  const [members, setMembers] = useState([]);
  const [filters, setFilters] = useState({
    q: "",
    stage_id: "",
    source: "",
    assigned_to: "",
  });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyLead);
  const [error, setError] = useState("");
  const [openLeadId, setOpenLeadId] = useState(null);
  const [selectedLeads, setSelectedLeads] = useState([]);

  const stageById = useMemo(
    () => Object.fromEntries(stages.map((s) => [s.id, s])),
    [stages]
  );

  async function loadLeads() {
    if (!currentId) return;
    const params = {};
    if (filters.q) params.q = filters.q;
    if (filters.stage_id) params.stage_id = filters.stage_id;
    if (filters.source) params.source = filters.source;
    if (filters.assigned_to) params.assigned_to = filters.assigned_to;
    const { data } = await api.get("/leads", { params });
    setLeads(data);
  }

  // Stages + members belong to the active vertical; reload when it changes
  useEffect(() => {
    if (!currentId) return;
    api.get("/stages").then((r) => setStages(r.data));
    if (isAdmin) {
      api
        .get("/users", { params: { vertical_id: currentId } })
        .then((r) => setMembers(r.data));
    }
    setSelectedLeads([]);
  }, [isAdmin, currentId]);

  useEffect(() => {
    loadLeads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, currentId]);

  async function addLead(e) {
    e.preventDefault();
    setError("");
    try {
      const payload = { ...form, vertical_id: currentId };
      if (!payload.assigned_to) delete payload.assigned_to;
      else payload.assigned_to = Number(payload.assigned_to);
      if (payload.neet_score === "") delete payload.neet_score;
      else payload.neet_score = Number(payload.neet_score);
      if (payload.neet_exam_year === "") delete payload.neet_exam_year;
      else payload.neet_exam_year = Number(payload.neet_exam_year);
      await api.post("/leads", payload);
      setForm(emptyLead);
      setShowForm(false);
      await loadLeads();
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to add lead");
    }
  }

  async function removeLead(id) {
    if (!confirm("Delete this lead?")) return;
    await api.delete(`/leads/${id}`);
    await loadLeads();
  }

  async function reassign(lead, value) {
    const assigned_to = value ? Number(value) : null;
    const { data } = await api.patch(`/leads/${lead.id}`, { assigned_to });
    setLeads((ls) => ls.map((l) => (l.id === lead.id ? data : l)));
  }

  function toggleSelectAll(e) {
    if (e.target.checked) setSelectedLeads(leads.map(l => l.id));
    else setSelectedLeads([]);
  }

  function toggleSelectLead(id) {
    setSelectedLeads(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  }

  async function bulkAssign(value) {
    if (selectedLeads.length === 0) return;
    const assigned_to = value ? Number(value) : null;
    try {
      await Promise.all(selectedLeads.map(id => api.patch(`/leads/${id}`, { assigned_to })));
      setSelectedLeads([]);
      await loadLeads();
    } catch (err) {
      alert("Failed to bulk assign some leads.");
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-800">
          Leads <span className="text-gray-400 text-sm">({leads.length})</span>
        </h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="bg-indigo-600 text-white rounded-lg px-3 py-2 text-sm font-medium hover:bg-indigo-700 shadow-sm"
        >
          {showForm ? "Close" : "+ Add lead"}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        <input
          placeholder="Search name / email / phone / company"
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          className="border rounded-md px-3 py-2 text-sm flex-1 min-w-[220px]"
        />
        <select
          value={filters.stage_id}
          onChange={(e) => setFilters({ ...filters, stage_id: e.target.value })}
          className="border rounded-md px-3 py-2 text-sm"
        >
          <option value="">All stages</option>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          placeholder="Source"
          value={filters.source}
          onChange={(e) => setFilters({ ...filters, source: e.target.value })}
          className="border rounded-md px-3 py-2 text-sm w-32"
        />
        {isAdmin && (
          <select
            value={filters.assigned_to}
            onChange={(e) =>
              setFilters({ ...filters, assigned_to: e.target.value })
            }
            className="border rounded-md px-3 py-2 text-sm"
          >
            <option value="">All assignees</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Bulk Actions Banner */}
      {selectedLeads.length > 0 && isAdmin && (
        <div className="bg-indigo-50 border border-indigo-100 text-indigo-800 rounded-xl p-3 mb-4 flex items-center gap-4 text-sm">
          <span className="font-medium">{selectedLeads.length} leads selected</span>
          <div className="flex items-center gap-2">
            <span className="text-gray-500">Assign to:</span>
            <select
              onChange={(e) => bulkAssign(e.target.value)}
              className="border border-indigo-200 rounded-md px-2 py-1 bg-white"
              value=""
            >
              <option value="" disabled>Select member...</option>
              <option value="">Unassigned</option>
              {members.filter(m => m.active).map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <button onClick={() => setSelectedLeads([])} className="ml-auto text-indigo-500 hover:text-indigo-700">Cancel</button>
        </div>
      )}

      {/* Add form (members' leads are auto-assigned to themselves) */}
      {showForm && (
        <form
          onSubmit={addLead}
          className="bg-white rounded-xl shadow p-4 mb-4 grid sm:grid-cols-3 gap-3"
        >
          {error && (
            <div className="sm:col-span-3 text-sm text-red-600 bg-red-50 rounded p-2">
              {error}
            </div>
          )}
          <input
            placeholder="Name *"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            placeholder="Company"
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            placeholder="Source (Meta / LinkedIn)"
            value={form.source}
            onChange={(e) => setForm({ ...form, source: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            placeholder="Alternative Phone"
            value={form.alt_phone}
            onChange={(e) => setForm({ ...form, alt_phone: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            placeholder="Location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="NEET Score"
            value={form.neet_score}
            onChange={(e) => setForm({ ...form, neet_score: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="NEET Exam Year"
            value={form.neet_exam_year}
            onChange={(e) => setForm({ ...form, neet_exam_year: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            placeholder="Preferred Countries"
            value={form.preferred_countries}
            onChange={(e) => setForm({ ...form, preferred_countries: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <input
            placeholder="Budget"
            value={form.budget}
            onChange={(e) => setForm({ ...form, budget: e.target.value })}
            className="border rounded-md px-3 py-2 text-sm"
          />
          {isAdmin ? (
            <select
              value={form.assigned_to}
              onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
              className="border rounded-md px-3 py-2 text-sm"
            >
              <option value="">Unassigned</option>
              {members
                .filter((m) => m.active)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          ) : (
            <div className="text-xs text-gray-400 self-center">
              Will be assigned to you
            </div>
          )}
          <div className="sm:col-span-3">
            <button className="bg-indigo-600 text-white rounded-md px-4 py-2 text-sm font-medium hover:bg-indigo-700">
              Save lead
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-left">
            <tr>
              {isAdmin && (
                <th className="px-4 py-3 w-10">
                  <input type="checkbox" checked={leads.length > 0 && selectedLeads.length === leads.length} onChange={toggleSelectAll} className="rounded text-indigo-600 focus:ring-indigo-500" />
                </th>
              )}
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Stage</th>
              <th className="px-4 py-3">Assignee</th>
              {isAdmin && <th className="px-4 py-3"></th>}
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => {
              const st = stageById[l.stage_id];
              return (
                <tr key={l.id} className={`border-t hover:bg-gray-50 ${selectedLeads.includes(l.id) ? 'bg-indigo-50/30' : ''}`}>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <input 
                        type="checkbox" 
                        checked={selectedLeads.includes(l.id)} 
                        onChange={() => toggleSelectLead(l.id)}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                    </td>
                  )}
                  <td className="px-4 py-3 font-medium">
                    <button
                      onClick={() => setOpenLeadId(l.id)}
                      className="text-indigo-700 hover:underline"
                    >
                      {l.name}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    <div>{l.email}</div>
                    <div className="text-xs">{l.phone}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{l.company}</td>
                  <td className="px-4 py-3">{l.source}</td>
                  <td className="px-4 py-3">
                    {st && (
                      <span
                        className="text-xs font-medium px-2 py-1 rounded-full text-white"
                        style={{ backgroundColor: st.color }}
                      >
                        {st.name}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {isAdmin ? (
                      <select
                        value={l.assigned_to || ""}
                        onChange={(e) => reassign(l, e.target.value)}
                        className="border rounded-md px-2 py-1 text-xs bg-white"
                      >
                        <option value="">Unassigned</option>
                        {members
                          .filter((m) => m.active || m.id === l.assigned_to)
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                      </select>
                    ) : (
                      l.assignee?.name || <span className="text-gray-300">—</span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => removeLead(l.id)}
                        className="text-xs text-gray-400 hover:text-red-600"
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {leads.length === 0 && (
              <tr>
                <td
                  colSpan={isAdmin ? 8 : 6}
                  className="px-4 py-10 text-center text-gray-400"
                >
                  No leads yet. {isAdmin && "Add one or import from Excel."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {openLeadId && (
        <LeadDrawer
          leadId={openLeadId}
          onClose={() => setOpenLeadId(null)}
          onUpdated={loadLeads}
        />
      )}
    </div>
  );
}
