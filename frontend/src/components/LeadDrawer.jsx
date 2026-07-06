import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import ContactIcons from "./ContactIcons";
import { mailHref } from "../utils/contact";

function timeAgo(iso) {
  const d = new Date(iso);
  return d.toLocaleString();
}

export default function LeadDrawer({ leadId, onClose, onUpdated }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canInvoice =
    user?.role === "admin" || (user?.modules || []).some((m) => m.slug === "accounts");
  const [lead, setLead] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [products, setProducts] = useState([]);
  const [notes, setNotes] = useState("");
  const [newComment, setNewComment] = useState("");
  const [tab, setTab] = useState("comments");
  const [savingNotes, setSavingNotes] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({});

  async function loadAll() {
    const [l, c, a, p] = await Promise.all([
      api.get(`/leads/${leadId}`),
      api.get(`/leads/${leadId}/comments`),
      api.get(`/leads/${leadId}/activity`),
      api.get("/products").catch(() => ({ data: [] })),
    ]);
    setLead(l.data);
    setNotes(l.data.notes || "");
    setEditForm(l.data);
    setComments(c.data);
    setActivity(a.data);
    setProducts(p.data);
  }

  useEffect(() => {
    if (leadId) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId]);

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
            <div className="p-5 border-b">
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

              {isEditing ? (
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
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
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <Detail label="Email" value={lead.email} href={mailHref(lead.email)} />
                  <Detail label="Phone" value={lead.phone} />
                  <Detail label="Alt Phone" value={lead.alt_phone} />
                  <Detail label="Location" value={lead.location} />
                  <Detail label="NEET Score" value={lead.neet_score} />
                  <Detail label="NEET Year" value={lead.neet_exam_year} />
                  <Detail label="Budget" value={lead.budget} />
                  <Detail label="Pref. Countries" value={lead.preferred_countries} />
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

            {/* Tabs */}
            <div className="flex border-b text-sm">
              {["comments", "activity"].map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-4 py-2 capitalize ${
                    tab === t
                      ? "border-b-2 border-indigo-600 text-indigo-700 font-medium"
                      : "text-gray-500"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5">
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
                <div className="space-y-3">
                  {activity.map((a) => (
                    <div key={a.id} className="text-sm flex gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
                      <div>
                        <span className="text-gray-700">
                          <b>{a.user?.name || "System"}</b>{" "}
                          {a.action.replace("_", " ")}
                        </span>
                        {a.detail && (
                          <span className="text-gray-500"> — {a.detail}</span>
                        )}
                        <div className="text-xs text-gray-400">
                          {timeAgo(a.created_at)}
                        </div>
                      </div>
                    </div>
                  ))}
                  {activity.length === 0 && (
                    <p className="text-gray-400 text-sm">No activity yet.</p>
                  )}
                </div>
              )}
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
