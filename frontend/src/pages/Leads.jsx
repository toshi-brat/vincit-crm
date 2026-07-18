import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useVertical } from "../vertical/VerticalContext";
import LeadDrawer from "../components/LeadDrawer";
import { downloadCSV } from "../utils/csv";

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
  age: "",
  experience: "",
  qualification: "",
  profile: "",
  assigned_to: "",
};

export default function Leads() {
  const { user } = useAuth();
  const { currentId, current } = useVertical();
  const isAdmin = user?.role === "admin";
  const isCareers = current?.slug === "careers";

  const [leads, setLeads] = useState([]);
  const [stages, setStages] = useState([]);
  const [members, setMembers] = useState([]);
  const [filters, setFilters] = useState({
    q: "",
    stage_id: "",
    source: "",
    assigned_to: "",
    activity_on: "",
    escalated_to_me: false,
  });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyLead);
  const [error, setError] = useState("");
  const [openLeadId, setOpenLeadId] = useState(null);
  const [selectedLeads, setSelectedLeads] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [searchParams, setSearchParams] = useSearchParams();

  // Deep-link from global search: /leads?open=<id>
  useEffect(() => {
    const openId = searchParams.get("open");
    if (openId) {
      setOpenLeadId(Number(openId));
      searchParams.delete("open");
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const stageById = useMemo(
    () => Object.fromEntries(stages.map((s) => [s.id, s])),
    [stages]
  );

  const totalPages =
    pageSize === "all" ? 1 : Math.max(1, Math.ceil(leads.length / pageSize));

  const pagedLeads = useMemo(() => {
    if (pageSize === "all") return leads;
    const start = (page - 1) * pageSize;
    return leads.slice(start, start + pageSize);
  }, [leads, page, pageSize]);

  // Keep page in range when the result set or size changes
  useEffect(() => {
    setPage((p) => Math.min(p, totalPages));
  }, [totalPages]);
  useEffect(() => {
    setPage(1);
  }, [filters, currentId, pageSize]);

  async function loadLeads() {
    if (!currentId) return;
    const params = {};
    if (filters.q) params.q = filters.q;
    if (filters.stage_id) params.stage_id = filters.stage_id;
    if (filters.source) params.source = filters.source;
    if (filters.assigned_to) params.assigned_to = filters.assigned_to;
    if (filters.activity_on) {
      params.activity_on = filters.activity_on;
      // A specific member picked → restrict to that member's own actions
      if (filters.assigned_to && filters.assigned_to !== "unassigned")
        params.activity_by = filters.assigned_to;
    }
    if (filters.escalated_to_me) params.escalated_to_me = true;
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

  // Select-all toggles the current page (bulk banner offers "all filtered")
  function toggleSelectAll(e) {
    const ids = pagedLeads.map((l) => l.id);
    if (e.target.checked) {
      setSelectedLeads((prev) => Array.from(new Set([...prev, ...ids])));
    } else {
      const idset = new Set(ids);
      setSelectedLeads((prev) => prev.filter((id) => !idset.has(id)));
    }
  }

  const pageAllSelected =
    pagedLeads.length > 0 &&
    pagedLeads.every((l) => selectedLeads.includes(l.id));

  function toggleSelectLead(id) {
    setSelectedLeads(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  }

  function exportCSV() {
    const rows = leads.map((l) => ({
      Name: l.name,
      Email: l.email || "",
      Phone: l.phone || "",
      "Alt Phone": l.alt_phone || "",
      Company: l.company || "",
      Source: l.source || "",
      Stage: stageById[l.stage_id]?.name || "",
      Assignee: l.assignee?.name || "",
      Product: l.product?.name || "",
      Location: l.location || "",
      ...(isCareers
        ? {
            Age: l.age || "",
            Qualification: l.qualification || "",
            Profile: l.profile || "",
            "Preferred Countries": l.preferred_countries || "",
            Remarks: l.notes || "",
          }
        : {
            "NEET Score": l.neet_score ?? "",
            "NEET Exam Year": l.neet_exam_year ?? "",
            "Preferred Countries": l.preferred_countries || "",
            Budget: l.budget || "",
          }),
      "Follow-up": l.follow_up_at || "",
      "Next Action": l.next_action || "",
      Notes: l.notes || "",
      "Created At": l.created_at,
    }));
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCSV(rows, `leads-${current?.name || "export"}-${stamp}.csv`);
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
        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            disabled={leads.length === 0}
            className="border border-gray-200 text-gray-600 rounded-lg px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-40"
          >
            ⬇ Export CSV
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="bg-indigo-600 text-white rounded-lg px-3 py-2 text-sm font-medium hover:bg-indigo-700 shadow-sm"
          >
            {showForm ? "Close" : "+ Add lead"}
          </button>
        </div>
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
            <option value="unassigned">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
        {/* Worked-on date: leads acted on that day (combine with assignee) */}
        <div
          className={`flex items-center gap-1.5 border rounded-md px-2 py-1 text-sm ${
            filters.activity_on
              ? "border-indigo-300 bg-indigo-50"
              : "border-gray-200"
          }`}
          title="Show leads worked on (activity) this date"
        >
          <span className="text-xs text-gray-500 pl-1">Worked</span>
          <input
            type="date"
            value={filters.activity_on}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) =>
              setFilters({ ...filters, activity_on: e.target.value })
            }
            className="text-sm bg-transparent outline-none"
          />
          {filters.activity_on && (
            <button
              onClick={() => setFilters({ ...filters, activity_on: "" })}
              className="text-gray-400 hover:text-gray-600 text-xs px-1"
              title="Clear date"
            >
              ✕
            </button>
          )}
        </div>
        <button
          onClick={() =>
            setFilters({ ...filters, escalated_to_me: !filters.escalated_to_me })
          }
          className={`rounded-md px-3 py-2 text-sm font-medium border ${
            filters.escalated_to_me
              ? "bg-amber-100 border-amber-300 text-amber-800"
              : "border-gray-200 text-gray-500 hover:border-gray-300"
          }`}
          title="Show only leads escalated to me for senior follow-up"
        >
          ⚡ Senior follow-ups
        </button>
      </div>

      {filters.activity_on && (
        <div className="mb-4 -mt-1 text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-md px-3 py-2">
          Showing <b>{leads.length}</b> lead{leads.length === 1 ? "" : "s"}{" "}
          {filters.assigned_to && filters.assigned_to !== "unassigned"
            ? `${
                members.find((m) => String(m.id) === String(filters.assigned_to))
                  ?.name || "this member"
              } worked on`
            : "worked on"}{" "}
          {new Date(filters.activity_on + "T00:00:00").toLocaleDateString(
            undefined,
            { weekday: "short", month: "short", day: "numeric" }
          )}
          . Open a lead → Activity tab to see exactly what changed, or use{" "}
          <b>Daily Report</b> for a full per-member timeline.
        </div>
      )}

      {/* Bulk Actions Banner */}
      {selectedLeads.length > 0 && isAdmin && (
        <div className="bg-indigo-50 border border-indigo-100 text-indigo-800 rounded-xl p-3 mb-4 flex items-center gap-4 text-sm flex-wrap">
          <span className="font-medium">{selectedLeads.length} selected</span>
          {selectedLeads.length < leads.length && (
            <button
              onClick={() => setSelectedLeads(leads.map((l) => l.id))}
              className="text-indigo-600 hover:text-indigo-800 underline"
            >
              Select all {leads.length} filtered
            </button>
          )}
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
          {isCareers ? (
            <>
              <input
                placeholder="Age"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="border rounded-md px-3 py-2 text-sm"
              />
              <input
                placeholder="Qualification"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="border rounded-md px-3 py-2 text-sm"
              />
              <input
                placeholder="Profile"
                value={form.profile}
                onChange={(e) => setForm({ ...form, profile: e.target.value })}
                className="border rounded-md px-3 py-2 text-sm"
              />
              <input
                placeholder="Preferred Countries"
                value={form.preferred_countries}
                onChange={(e) => setForm({ ...form, preferred_countries: e.target.value })}
                className="border rounded-md px-3 py-2 text-sm"
              />
            </>
          ) : (
            <>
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
            </>
          )}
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
                  <input type="checkbox" checked={pageAllSelected} onChange={toggleSelectAll} className="rounded text-indigo-600 focus:ring-indigo-500" title="Select this page" />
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
            {pagedLeads.map((l) => {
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
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {st && (
                        <span
                          className="text-xs font-medium px-2 py-1 rounded-full text-white"
                          style={{ backgroundColor: st.color }}
                        >
                          {st.name}
                        </span>
                      )}
                      {l.escalation_status === "open" && (
                        <span
                          className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-300"
                          title={`Senior follow-up → ${
                            l.escalated_to?.name || ""
                          }${l.escalation_note ? `: ${l.escalation_note}` : ""}`}
                        >
                          ⚡ {l.escalated_to?.name || "Senior"}
                        </span>
                      )}
                    </div>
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

      {/* Pagination */}
      {leads.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 mt-3 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <span>Show</span>
            <select
              value={pageSize}
              onChange={(e) =>
                setPageSize(
                  e.target.value === "all" ? "all" : Number(e.target.value)
                )
              }
              className="border rounded-md px-2 py-1 bg-white"
            >
              {[50, 100, 200, 500].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
              <option value="all">All</option>
            </select>
            <span className="text-gray-400">
              {pageSize === "all"
                ? `${leads.length} leads`
                : `${(page - 1) * pageSize + 1}–${Math.min(
                    page * pageSize,
                    leads.length
                  )} of ${leads.length}`}
            </span>
          </div>

          {pageSize !== "all" && totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(1)}
                disabled={page === 1}
                className="px-2 py-1 rounded-md border disabled:opacity-40 hover:bg-gray-50"
              >
                «
              </button>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-2 py-1 rounded-md border disabled:opacity-40 hover:bg-gray-50"
              >
                ‹ Prev
              </button>
              <span className="px-2 text-gray-500">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-2 py-1 rounded-md border disabled:opacity-40 hover:bg-gray-50"
              >
                Next ›
              </button>
              <button
                onClick={() => setPage(totalPages)}
                disabled={page === totalPages}
                className="px-2 py-1 rounded-md border disabled:opacity-40 hover:bg-gray-50"
              >
                »
              </button>
            </div>
          )}
        </div>
      )}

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
