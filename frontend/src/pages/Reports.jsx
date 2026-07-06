import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useVertical } from "../vertical/VerticalContext";

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const { user } = useAuth();
  const { currentId, current } = useVertical();
  const isAdmin = user?.role === "admin";

  const [templates, setTemplates] = useState([]);
  const [fields, setFields] = useState([]);
  const [wonLeads, setWonLeads] = useState([]);
  const [history, setHistory] = useState([]);

  const [uploadName, setUploadName] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const [templateId, setTemplateId] = useState("");
  const [leadId, setLeadId] = useState("");
  const [genBusy, setGenBusy] = useState(false);
  const [genError, setGenError] = useState("");

  async function loadTemplates() {
    if (!currentId) return;
    const { data } = await api.get("/reports/templates", {
      params: { vertical_id: currentId },
    });
    setTemplates(data);
  }

  async function loadWonLeads() {
    if (!currentId) return;
    const { data: stages } = await api.get("/stages");
    const wonStageIds = stages.filter((s) => s.is_won).map((s) => s.id);
    const results = await Promise.all(
      wonStageIds.map((sid) =>
        api.get("/leads", { params: { stage_id: sid, limit: 500 } })
      )
    );
    const merged = results.flatMap((r) => r.data);
    const seen = new Set();
    setWonLeads(merged.filter((l) => (seen.has(l.id) ? false : seen.add(l.id))));
  }

  useEffect(() => {
    loadTemplates();
    loadWonLeads();
    setTemplateId("");
    setLeadId("");
    setHistory([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  useEffect(() => {
    if (isAdmin) api.get("/reports/fields").then((r) => setFields(r.data.fields));
  }, [isAdmin]);

  useEffect(() => {
    if (!leadId) {
      setHistory([]);
      return;
    }
    api
      .get("/reports/history", { params: { lead_id: leadId } })
      .then((r) => setHistory(r.data));
  }, [leadId]);

  async function uploadTemplate(e) {
    e.preventDefault();
    setUploadError("");
    setUploadBusy(true);
    try {
      const fd = new FormData();
      fd.append("vertical_id", currentId);
      fd.append("name", uploadName);
      fd.append("file", uploadFile);
      await api.post("/reports/templates", fd);
      setUploadName("");
      setUploadFile(null);
      await loadTemplates();
    } catch (err) {
      setUploadError(err?.response?.data?.detail || "Upload failed");
    } finally {
      setUploadBusy(false);
    }
  }

  async function deleteTemplate(id) {
    if (!confirm("Delete this template?")) return;
    await api.delete(`/reports/templates/${id}`);
    await loadTemplates();
  }

  async function generate() {
    setGenError("");
    setGenBusy(true);
    try {
      const fd = new FormData();
      fd.append("lead_id", leadId);
      fd.append("template_id", templateId);
      const res = await api.post("/reports/generate", fd, { responseType: "blob" });
      const lead = wonLeads.find((l) => l.id === Number(leadId));
      const tpl = templates.find((t) => t.id === Number(templateId));
      downloadBlob(res.data, `${lead?.name || "report"} - ${tpl?.name || "report"}.docx`);
      const { data } = await api.get("/reports/history", { params: { lead_id: leadId } });
      setHistory(data);
    } catch (err) {
      setGenError("Could not generate report");
    } finally {
      setGenBusy(false);
    }
  }

  async function redownload(id) {
    const res = await api.get(`/reports/download/${id}`, { responseType: "blob" });
    downloadBlob(res.data, `report-${id}.docx`);
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Reports</h1>
        <p className="text-sm text-slate-500">
          {current?.name} · generate client documents from a pre-defined template
        </p>
      </div>

      {isAdmin && (
        <div className="card p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Templates</h2>

          {fields.length > 0 && (
            <div className="mb-4 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-500">
              Use these placeholders in your .docx template (Word: Insert → Quick
              Parts, or just type them as text):{" "}
              <span className="font-mono text-slate-700">
                {fields.map((f) => `{{${f}}}`).join("  ")}
              </span>
            </div>
          )}

          {templates.length > 0 && (
            <ul className="mb-4 divide-y divide-slate-100 border border-slate-100 rounded-lg">
              {templates.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between px-3 py-2 text-sm"
                >
                  <div>
                    <div className="font-medium text-slate-700">{t.name}</div>
                    <div className="text-xs text-slate-400">{t.filename}</div>
                  </div>
                  <button
                    onClick={() => deleteTemplate(t.id)}
                    className="text-xs text-slate-400 hover:text-red-600"
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={uploadTemplate} className="flex flex-wrap items-end gap-2">
            {uploadError && (
              <div className="w-full text-sm text-red-600 bg-red-50 rounded p-2">
                {uploadError}
              </div>
            )}
            <div className="flex-1 min-w-[160px]">
              <label className="block text-xs text-slate-500 mb-1">
                Template name
              </label>
              <input
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                required
                placeholder="e.g. Admission Offer Letter"
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                .docx file
              </label>
              <input
                type="file"
                accept=".docx"
                required
                onChange={(e) => setUploadFile(e.target.files[0])}
                className="text-sm"
              />
            </div>
            <button disabled={uploadBusy} className="btn-primary">
              {uploadBusy ? "Uploading…" : "Upload"}
            </button>
          </form>
        </div>
      )}

      <div className="card p-5">
        <h2 className="font-semibold text-slate-800 mb-3">Generate a report</h2>
        {genError && (
          <div className="mb-3 text-sm text-red-600 bg-red-50 rounded p-2">
            {genError}
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-3 mb-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              Won lead
            </label>
            <select
              value={leadId}
              onChange={(e) => setLeadId(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            >
              <option value="">— select —</option>
              {wonLeads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                  {l.product ? ` · ${l.product.name}` : ""}
                </option>
              ))}
            </select>
            {wonLeads.length === 0 && (
              <p className="text-xs text-slate-400 mt-1">
                No won leads in this vertical yet.
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              Template
            </label>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            >
              <option value="">— select —</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {templates.length === 0 && (
              <p className="text-xs text-slate-400 mt-1">
                {isAdmin
                  ? "Upload a template above first."
                  : "No templates yet — ask an admin to upload one."}
              </p>
            )}
          </div>
        </div>
        <button
          onClick={generate}
          disabled={!leadId || !templateId || genBusy}
          className="btn-primary disabled:opacity-50"
        >
          {genBusy ? "Generating…" : "Generate & download"}
        </button>

        {history.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-100">
            <div className="text-xs font-medium text-slate-500 mb-2">
              Previously generated for this lead
            </div>
            <ul className="space-y-1">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">
                    {new Date(h.created_at).toLocaleString()}
                  </span>
                  <button
                    onClick={() => redownload(h.id)}
                    className="text-indigo-600 hover:underline text-xs"
                  >
                    Re-download
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
