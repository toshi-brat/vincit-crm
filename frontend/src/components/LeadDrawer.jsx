import { useEffect, useState } from "react";
import api from "../api/client";

function timeAgo(iso) {
  const d = new Date(iso);
  return d.toLocaleString();
}

export default function LeadDrawer({ leadId, onClose, onUpdated }) {
  const [lead, setLead] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [notes, setNotes] = useState("");
  const [newComment, setNewComment] = useState("");
  const [tab, setTab] = useState("comments");
  const [savingNotes, setSavingNotes] = useState(false);

  async function loadAll() {
    const [l, c, a] = await Promise.all([
      api.get(`/leads/${leadId}`),
      api.get(`/leads/${leadId}/comments`),
      api.get(`/leads/${leadId}/activity`),
    ]);
    setLead(l.data);
    setNotes(l.data.notes || "");
    setComments(c.data);
    setActivity(a.data);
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
                <div>
                  <h2 className="text-lg font-bold text-gray-800">
                    {lead.name}
                  </h2>
                  {lead.company && (
                    <p className="text-sm text-gray-500">{lead.company}</p>
                  )}
                </div>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-700 text-xl leading-none"
                >
                  ×
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <Detail label="Email" value={lead.email} />
                <Detail label="Phone" value={lead.phone} />
                <Detail label="Source" value={lead.source} />
                <Detail label="Assignee" value={lead.assignee?.name} />
              </div>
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

function Detail({ label, value }) {
  return (
    <div>
      <div className="text-xs text-gray-400">{label}</div>
      <div className="text-gray-700">{value || "—"}</div>
    </div>
  );
}
