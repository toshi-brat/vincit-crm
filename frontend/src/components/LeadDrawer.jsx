import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useVertical } from "../vertical/VerticalContext";
import ContactIcons from "./ContactIcons";
import { mailHref } from "../utils/contact";
import { MODULES_LIVE } from "../moduleFlags";

function timeAgo(iso) {
  const d = new Date(iso);
  return d.toLocaleString();
}

// Visual treatment per activity action — colored dot + glyph.
const ACTIVITY_STYLE = {
  created: { color: "#6366f1", glyph: "✚", label: "created" },
  stage_changed: { color: "#0D9488", glyph: "→", label: "moved stage" },
  assigned: { color: "#9333EA", glyph: "◆", label: "assigned" },
  product_set: { color: "#C9A227", glyph: "★", label: "product" },
  follow_up: { color: "#EA580C", glyph: "⏰", label: "follow-up" },
};
function actStyle(action) {
  return (
    ACTIVITY_STYLE[action] || {
      color: "#6B7280",
      glyph: "•",
      label: action.replace(/_/g, " "),
    }
  );
}

export default function LeadDrawer({ leadId, onClose, onUpdated }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { current, currentId } = useVertical();
  const isCareers = current?.slug === "careers";
  const canInvoice =
    MODULES_LIVE.accounts &&
    (user?.role === "admin" || (user?.modules || []).some((m) => m.slug === "accounts"));
  const [lead, setLead] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [products, setProducts] = useState([]);
  const [members, setMembers] = useState([]);
  const [notes, setNotes] = useState("");
  const [newComment, setNewComment] = useState("");
  const [tab, setTab] = useState("comments");
  const [savingNotes, setSavingNotes] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [stages, setStages] = useState([]);
  const [showEscalate, setShowEscalate] = useState(false);
  const [escalateTo, setEscalateTo] = useState("");
  const [escalateNote, setEscalateNote] = useState("");
  const [escalateBusy, setEscalateBusy] = useState(false);
  const [resolveStageId, setResolveStageId] = useState("");
  const [showBrochure, setShowBrochure] = useState(false);
  const [brochureIds, setBrochureIds] = useState([]);
  const [brochureBusy, setBrochureBusy] = useState(false);

  async function loadAll() {
    // Only the lead detail is essential; the rest degrade gracefully so one
    // failing call can't leave the drawer stuck on "Loading…".
    const [l, c, a, p, m, s] = await Promise.all([
      api.get(`/leads/${leadId}`),
      api.get(`/leads/${leadId}/comments`).catch(() => ({ data: [] })),
      api.get(`/leads/${leadId}/activity`).catch(() => ({ data: [] })),
      api.get("/products").catch(() => ({ data: [] })),
      api.get("/leads/members").catch(() => ({ data: [] })),
      api.get("/stages").catch(() => ({ data: [] })),
    ]);
    setLead(l.data);
    setNotes(l.data.notes || "");
    setEditForm(l.data);
    setComments(c.data);
    setActivity(a.data);
    setProducts(p.data);
    setMembers(m.data);
    setStages(s.data);
  }

  async function escalate() {
    if (!escalateTo) return;
    setEscalateBusy(true);
    try {
      await api.post(`/leads/${leadId}/escalate`, {
        to_user_id: Number(escalateTo),
        note: escalateNote || null,
      });
      setShowEscalate(false);
      setEscalateTo("");
      setEscalateNote("");
      await loadAll();
      onUpdated?.();
    } catch (err) {
      alert(err?.response?.data?.detail || "Failed to assign to senior");
    } finally {
      setEscalateBusy(false);
    }
  }

  async function resolveEscalation() {
    setEscalateBusy(true);
    try {
      await api.post(`/leads/${leadId}/resolve-escalation`, {
        stage_id: resolveStageId ? Number(resolveStageId) : null,
      });
      setResolveStageId("");
      await loadAll();
      onUpdated?.();
    } catch (err) {
      alert(err?.response?.data?.detail || "Failed to resolve");
    } finally {
      setEscalateBusy(false);
    }
  }

  useEffect(() => {
    if (leadId) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId]);

  function openBrochurePicker() {
    // Pre-select the lead's currently linked product, if any.
    if (brochureIds.length === 0 && lead?.product_id) {
      setBrochureIds([lead.product_id]);
    }
    setShowBrochure(true);
  }

  function toggleBrochureId(id) {
    setBrochureIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function downloadLeadBrochure() {
    if (brochureIds.length === 0) return;
    setBrochureBusy(true);
    try {
      const res = await api.post(
        "/counselling/brochure",
        {
          product_ids: brochureIds,
          student_name: lead.name,
          phone: lead.phone || null,
          lead_id: lead.id,
        },
        { params: { vertical_id: currentId }, responseType: "blob" }
      );
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `MBBS_Brochure_${lead.name.replace(/\s+/g, "_")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setShowBrochure(false);
      setBrochureIds([]);
      const [a2] = await Promise.all([api.get(`/leads/${leadId}/activity`)]);
      setActivity(a2.data);
    } catch {
      alert("Failed to generate brochure");
    } finally {
      setBrochureBusy(false);
    }
  }

  async function saveNotes() {
    setSavingNotes(true);
    try {
      await api.patch(`/leads/${leadId}`, { notes });
      onUpdated?.();
    } finally {
      setSavingNotes(false);
    }
  }

  async function saveDetails() {
    try {
      const payload = { ...editForm };
      if (payload.neet_score === "") payload.neet_score = null;
      else if (payload.neet_score != null) payload.neet_score = Number(payload.neet_score);
      if (payload.neet_exam_year === "") payload.neet_exam_year = null;
      else if (payload.neet_exam_year != null) payload.neet_exam_year = Number(payload.neet_exam_year);
      
      if (payload.product_id === "" || payload.product_id === undefined)
        payload.product_id = null;
      else if (payload.product_id != null)
        payload.product_id = Number(payload.product_id);

      const { data } = await api.patch(`/leads/${leadId}`, payload);
      setLead(data);
      setIsEditing(false);
      onUpdated?.();
    } catch (err) {
      alert("Failed to update lead details");
    }
  }

  async function postComment(e) {
    e.preventDefault();
    if (!newComment.trim()) return;
    await api.post(`/leads/${leadId}/comments`, { body: newComment });
    setNewComment("");
    const [c, a] = await Promise.all([
      api.get(`/leads/${leadId}/comments`),
      api.get(`/leads/${leadId}/activity`),
    ]);
    setComments(c.data);
    setActivity(a.data);
  }

  if (!leadId) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* backdrop */}
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />

      <div className="relative w-full max-w-md bg-white h-full shadow-xl flex flex-col">
        {!lead ? (
          <div className="p-6 text-gray-400">Loading…</div>
        ) : (
          <>
            {/* Fixed header — always visible */}
            <div className="p-5 border-b shrink-0">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-gray-800">
                      {lead.name}
                    </h2>
                    <button
                      onClick={() => setIsEditing(!isEditing)}
                      className="text-xs text-indigo-600 hover:underline ml-2"
                    >
                      {isEditing ? "Cancel" : "Edit"}
                    </button>
                  </div>
                  {!isEditing && lead.company && (
                    <p className="text-sm text-gray-500">{lead.company}</p>
                  )}
                  {!isEditing && (
                    <div className="flex items-center gap-3 mt-2">
                      <ContactIcons
                        phone={lead.phone}
                        email={lead.email}
                        message={`Hi ${lead.name}, `}
                      />
                      {canInvoice && (
                        <button
                          onClick={() => navigate(`/invoices?lead_id=${lead.id}`)}
                          className="text-xs text-indigo-600 hover:underline"
                        >
                          Create invoice
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-700 text-xl leading-none"
                >
                  ×
                </button>
              </div>
            </div>

            {/* Scrollable body: details, notes, tabs, tab content */}
            <div className="flex-1 overflow-y-auto">
              <div className="p-5 border-b">
              {isEditing ? (
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-500">Name</label>
                    <input className="w-full border rounded px-2 py-1" value={editForm.name || ""} onChange={e => setEditForm({...editForm, name: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500">Email</label>
                    <input className="w-full border rounded px-2 py-1" value={editForm.email || ""} onChange={e => setEditForm({...editForm, email: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500">Phone</label>
                    <input className="w-full border rounded px-2 py-1" value={editForm.phone || ""} onChange={e => setEditForm({...editForm, phone: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500">Alt Phone</label>
                    <input className="w-full border rounded px-2 py-1" value={editForm.alt_phone || ""} onChange={e => setEditForm({...editForm, alt_phone: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500">Company</label>
                    <input className="w-full border rounded px-2 py-1" value={editForm.company || ""} onChange={e => setEditForm({...editForm, company: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500">Location</label>
                    <input className="w-full border rounded px-2 py-1" value={editForm.location || ""} onChange={e => setEditForm({...editForm, location: e.target.value})} />
                  </div>
                  {isCareers ? (
                    <>
                      <div>
                        <label className="block text-xs text-gray-500">Age</label>
                        <input className="w-full border rounded px-2 py-1" value={editForm.age || ""} onChange={e => setEditForm({...editForm, age: e.target.value})} />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500">Qualification</label>
                        <input className="w-full border rounded px-2 py-1" value={editForm.qualification || ""} onChange={e => setEditForm({...editForm, qualification: e.target.value})} />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500">Profile</label>
                        <input className="w-full border rounded px-2 py-1" value={editForm.profile || ""} onChange={e => setEditForm({...editForm, profile: e.target.value})} />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs text-gray-500">Preferred Countries</label>
                        <input className="w-full border rounded px-2 py-1" value={editForm.preferred_countries || ""} onChange={e => setEditForm({...editForm, preferred_countries: e.target.value})} />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs text-gray-500">NEET Score</label>
                        <input type="number" className="w-full border rounded px-2 py-1" value={editForm.neet_score || ""} onChange={e => setEditForm({...editForm, neet_score: e.target.value})} />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500">NEET Year</label>
                        <input type="number" className="w-full border rounded px-2 py-1" value={editForm.neet_exam_year || ""} onChange={e => setEditForm({...editForm, neet_exam_year: e.target.value})} />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500">Budget</label>
                        <input className="w-full border rounded px-2 py-1" value={editForm.budget || ""} onChange={e => setEditForm({...editForm, budget: e.target.value})} />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs text-gray-500">Preferred Countries</label>
                        <input className="w-full border rounded px-2 py-1" value={editForm.preferred_countries || ""} onChange={e => setEditForm({...editForm, preferred_countries: e.target.value})} />
                      </div>
                    </>
                  )}
                  <div>
                    <label className="block text-xs text-gray-500">Follow-up date</label>
                    <input type="date" className="w-full border rounded px-2 py-1" value={editForm.follow_up_at || ""} onChange={e => setEditForm({...editForm, follow_up_at: e.target.value || null})} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500">Next action</label>
                    <input className="w-full border rounded px-2 py-1" placeholder="e.g. Call re documents" value={editForm.next_action || ""} onChange={e => setEditForm({...editForm, next_action: e.target.value})} />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-500">Product (interest)</label>
                    <select
                      className="w-full border rounded px-2 py-1"
                      value={editForm.product_id ?? ""}
                      onChange={e => setEditForm({...editForm, product_id: e.target.value})}
                    >
                      <option value="">— none —</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}{p.country ? ` · ${p.country}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 flex justify-end">
                    <button onClick={saveDetails} className="bg-indigo-600 text-white rounded-md px-4 py-1.5 text-xs font-medium hover:bg-indigo-700">Save Details</button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <Detail label="Email" value={lead.email} href={mailHref(lead.email)} />
                  <Detail label="Phone" value={lead.phone} />
                  <Detail label="Alt Phone" value={lead.alt_phone} />
                  <Detail label="Location" value={lead.location} />
                  {isCareers ? (
                    <>
                      <Detail label="Age" value={lead.age} />
                      <Detail label="Qualification" value={lead.qualification} />
                      <Detail label="Profile" value={lead.profile} />
                      <Detail label="Pref. Countries" value={lead.preferred_countries} />
                      <Detail label="Remarks" value={lead.notes} />
                    </>
                  ) : (
                    <>
                      <Detail label="NEET Score" value={lead.neet_score} />
                      <Detail label="NEET Year" value={lead.neet_exam_year} />
                      <Detail label="Budget" value={lead.budget} />
                      <Detail label="Pref. Countries" value={lead.preferred_countries} />
                    </>
                  )}
                  <Detail label="Source" value={lead.source} />
                  <Detail label="Assignee" value={lead.assignee?.name} />
                  <Detail label="Follow-up" value={lead.follow_up_at} />
                  <Detail label="Next action" value={lead.next_action} />
                  <div className="col-span-2">
                    <div className="text-xs text-gray-400">Product</div>
                    {lead.product ? (
                      <span className="inline-flex items-center gap-1.5 mt-0.5 text-xs bg-gradient-to-r from-[#E9C767]/20 to-[#C9A227]/20 text-[#8a6d14] border border-[#C9A227]/30 rounded-full px-2.5 py-1 font-medium">
                        {lead.product.name}
                        {lead.product.country && <span className="opacity-70">· {lead.product.country}</span>}
                        {lead.product.price && <span className="opacity-70">· {lead.product.price}</span>}
                      </span>
                    ) : (
                      <div className="text-gray-400 text-sm">— not set —</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Senior follow-up (escalation) */}
            <div className="p-5 border-b">
              {lead.escalation_status === "open" ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm">
                      <div className="font-semibold text-amber-800 flex items-center gap-1.5">
                        <span>⚡</span> Senior follow-up
                      </div>
                      <div className="text-amber-700 mt-0.5">
                        Assigned to <b>{lead.escalated_to?.name || "—"}</b>
                        {lead.escalated_by && (
                          <> by {lead.escalated_by.name}</>
                        )}
                        {lead.escalated_at && (
                          <> · {new Date(lead.escalated_at).toLocaleDateString()}</>
                        )}
                      </div>
                      {lead.escalation_note && (
                        <div className="text-amber-900 mt-1 italic">
                          "{lead.escalation_note}"
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <select
                      value={resolveStageId}
                      onChange={(e) => setResolveStageId(e.target.value)}
                      className="flex-1 border rounded-md px-2 py-1.5 text-xs bg-white"
                      title="Optionally move this lead to a stage when resolving"
                    >
                      <option value="">Keep current stage</option>
                      {stages.map((s) => (
                        <option key={s.id} value={s.id}>
                          Move to: {s.name}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={resolveEscalation}
                      disabled={escalateBusy}
                      className="shrink-0 text-xs bg-green-600 text-white rounded-md px-3 py-1.5 font-medium hover:bg-green-700 disabled:opacity-50"
                    >
                      ✓ Resolve
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <label className="text-xs text-gray-500">
                      Senior follow-up
                      {lead.escalation_status === "resolved" && (
                        <span className="ml-1.5 text-green-600">· last one resolved ✓</span>
                      )}
                    </label>
                    <button
                      onClick={() => setShowEscalate((v) => !v)}
                      className="text-xs text-indigo-600 hover:underline"
                    >
                      {showEscalate ? "Cancel" : "Assign to senior"}
                    </button>
                  </div>
                  {showEscalate && (
                    <div className="mt-2 space-y-2">
                      <select
                        value={escalateTo}
                        onChange={(e) => setEscalateTo(e.target.value)}
                        className="w-full border rounded-md px-2 py-1.5 text-sm"
                      >
                        <option value="">Select senior…</option>
                        {members
                          .filter(
                            (m) =>
                              m.id !== user.id && m.id !== lead.assigned_to
                          )
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                      </select>
                      <textarea
                        value={escalateNote}
                        onChange={(e) => setEscalateNote(e.target.value)}
                        placeholder="Why? (e.g. needs senior call re: documents)"
                        rows={2}
                        className="w-full border rounded-md px-2 py-1.5 text-sm"
                      />
                      <button
                        onClick={escalate}
                        disabled={!escalateTo || escalateBusy}
                        className="w-full bg-indigo-600 text-white rounded-md px-3 py-1.5 text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {escalateBusy ? "Assigning…" : "Assign to senior for follow-up"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* MBBS abroad brochure */}
            {!isCareers && (
              <div className="p-5 border-b">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-gray-500">
                    Student brochure
                  </label>
                  <button
                    onClick={() =>
                      showBrochure ? setShowBrochure(false) : openBrochurePicker()
                    }
                    className="text-xs text-indigo-600 hover:underline"
                  >
                    {showBrochure ? "Cancel" : "Build brochure"}
                  </button>
                </div>
                {showBrochure && (
                  <div className="mt-2">
                    <div className="max-h-40 overflow-y-auto border rounded-md divide-y">
                      {products
                        .filter((p) => p.kind === "abroad_university")
                        .map((p) => (
                          <label
                            key={p.id}
                            className="flex items-center gap-2 px-2 py-1.5 text-xs hover:bg-gray-50 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={brochureIds.includes(p.id)}
                              onChange={() => toggleBrochureId(p.id)}
                              className="rounded text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="flex-1 truncate">{p.name}</span>
                            {p.country && (
                              <span className="text-gray-400 shrink-0">
                                {p.country}
                              </span>
                            )}
                          </label>
                        ))}
                      {products.filter((p) => p.kind === "abroad_university")
                        .length === 0 && (
                        <div className="px-2 py-3 text-xs text-gray-400">
                          No abroad universities in the catalogue yet.
                        </div>
                      )}
                    </div>
                    <button
                      onClick={downloadLeadBrochure}
                      disabled={brochureIds.length === 0 || brochureBusy}
                      className="mt-2 w-full bg-indigo-600 text-white rounded-md px-3 py-1.5 text-xs font-medium hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {brochureBusy
                        ? "Generating…"
                        : `Download PDF (${brochureIds.length} selected)`}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Notes */}
            <div className="p-5 border-b">
              <label className="block text-xs text-gray-500 mb-1">Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full border rounded-md px-3 py-2 text-sm"
              />
              <button
                onClick={saveNotes}
                disabled={savingNotes}
                className="mt-2 text-xs bg-gray-100 hover:bg-gray-200 rounded px-3 py-1.5 disabled:opacity-50"
              >
                {savingNotes ? "Saving…" : "Save notes"}
              </button>
            </div>

            {/* Tabs — sticky so Activity/Comments stay reachable while scrolling */}
            <div className="sticky top-0 z-10 flex border-b bg-white text-sm shadow-sm">
              {[
                { id: "comments", count: comments.length },
                { id: "activity", count: activity.length },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`px-4 py-2.5 capitalize flex items-center gap-1.5 ${
                    tab === t.id
                      ? "border-b-2 border-indigo-600 text-indigo-700 font-semibold"
                      : "text-gray-500 hover:text-gray-700"
                  }`}
                >
                  {t.id}
                  {t.count > 0 && (
                    <span
                      className={`text-[10px] rounded-full px-1.5 py-0.5 ${
                        tab === t.id
                          ? "bg-indigo-100 text-indigo-700"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="p-5">
              {tab === "comments" ? (
                <>
                  <form onSubmit={postComment} className="mb-4">
                    <textarea
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Add a comment…"
                      rows={2}
                      className="w-full border rounded-md px-3 py-2 text-sm"
                    />
                    <button className="mt-2 bg-indigo-600 text-white rounded-md px-3 py-1.5 text-xs font-medium hover:bg-indigo-700">
                      Post comment
                    </button>
                  </form>
                  <div className="space-y-3">
                    {comments.map((c) => (
                      <div key={c.id} className="text-sm">
                        <div className="flex justify-between">
                          <span className="font-medium text-gray-700">
                            {c.user?.name}
                          </span>
                          <span className="text-xs text-gray-400">
                            {timeAgo(c.created_at)}
                          </span>
                        </div>
                        <p className="text-gray-600 whitespace-pre-wrap">
                          {c.body}
                        </p>
                      </div>
                    ))}
                    {comments.length === 0 && (
                      <p className="text-gray-400 text-sm">No comments yet.</p>
                    )}
                  </div>
                </>
              ) : (
                <div className="relative">
                  {/* vertical timeline rail */}
                  {activity.length > 0 && (
                    <span className="absolute left-[11px] top-1 bottom-1 w-px bg-gray-200" />
                  )}
                  <div className="space-y-4">
                    {activity.map((a) => {
                      const s = actStyle(a.action);
                      return (
                        <div key={a.id} className="relative flex gap-3 text-sm">
                          <span
                            className="relative z-10 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 text-white"
                            style={{ backgroundColor: s.color }}
                          >
                            {s.glyph}
                          </span>
                          <div className="min-w-0 flex-1 pb-1">
                            <div className="text-gray-800">
                              <b>{a.user?.name || "System"}</b>{" "}
                              <span className="text-gray-500">{s.label}</span>
                            </div>
                            {a.detail && (
                              <div className="text-gray-700 font-medium">
                                {a.detail}
                              </div>
                            )}
                            <div className="text-xs text-gray-400 mt-0.5">
                              {timeAgo(a.created_at)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {activity.length === 0 && (
                    <p className="text-gray-400 text-sm">No activity yet.</p>
                  )}
                </div>
              )}
            </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Detail({ label, value, href }) {
  return (
    <div>
      <div className="text-xs text-gray-400">{label}</div>
      {value && href ? (
        <a
          href={href}
          onClick={(e) => e.stopPropagation()}
          className="text-indigo-600 hover:underline"
        >
          {value}
        </a>
      ) : (
        <div className="text-gray-700">{value || "—"}</div>
      )}
    </div>
  );
}
