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

const emptyEducation = { institution: "", degree: "", field: "", start_year: "", end_year: "", score: "" };
const emptyExperience = { company: "", role: "", location: "", start_date: "", end_date: "", description: "" };

const emptyForm = {
  full_name: "",
  email: "",
  phone: "",
  location: "",
  summary: "",
  education: [{ ...emptyEducation }],
  experience: [{ ...emptyExperience }],
  skillsText: "",
  certificationsText: "",
};

function toForm(resume) {
  return {
    full_name: resume.full_name || "",
    email: resume.email || "",
    phone: resume.phone || "",
    location: resume.location || "",
    summary: resume.summary || "",
    education: resume.education?.length ? resume.education : [{ ...emptyEducation }],
    experience: resume.experience?.length ? resume.experience : [{ ...emptyExperience }],
    skillsText: (resume.skills || []).join(", "),
    certificationsText: (resume.certifications || []).join(", "),
  };
}

export default function Resumes() {
  const { user } = useAuth();
  const { currentId, current } = useVertical();
  const isAdmin = user?.role === "admin";

  const [resumes, setResumes] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [genBusy, setGenBusy] = useState(false);

  async function loadList() {
    if (!currentId) return;
    const { data } = await api.get("/resumes", { params: { vertical_id: currentId } });
    setResumes(data);
  }

  useEffect(() => {
    loadList();
    setOpenId(null);
    setForm(emptyForm);
    setHistory([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  function startNew() {
    setOpenId("new");
    setForm(emptyForm);
    setHistory([]);
    setError("");
  }

  async function openResume(id) {
    const { data } = await api.get(`/resumes/${id}`);
    setOpenId(id);
    setForm(toForm(data));
    setError("");
    const { data: hist } = await api.get(`/resumes/${id}/history`);
    setHistory(hist);
  }

  function updateEntry(section, idx, key, value) {
    setForm((f) => {
      const rows = [...f[section]];
      rows[idx] = { ...rows[idx], [key]: value };
      return { ...f, [section]: rows };
    });
  }

  function addEntry(section, empty) {
    setForm((f) => ({ ...f, [section]: [...f[section], { ...empty }] }));
  }

  function removeEntry(section, idx) {
    setForm((f) => ({ ...f, [section]: f[section].filter((_, i) => i !== idx) }));
  }

  function payload() {
    return {
      vertical_id: currentId,
      full_name: form.full_name,
      email: form.email || null,
      phone: form.phone || null,
      location: form.location || null,
      summary: form.summary || null,
      education: form.education.filter((e) => e.institution || e.degree),
      experience: form.experience.filter((e) => e.company || e.role),
      skills: form.skillsText.split(",").map((s) => s.trim()).filter(Boolean),
      certifications: form.certificationsText.split(",").map((s) => s.trim()).filter(Boolean),
    };
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (openId === "new") {
        const { data } = await api.post("/resumes", payload());
        await loadList();
        await openResume(data.id);
      } else {
        const { vertical_id, ...body } = payload();
        await api.patch(`/resumes/${openId}`, body);
        await loadList();
        await openResume(openId);
      }
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to save resume");
    } finally {
      setBusy(false);
    }
  }

  async function deleteResume() {
    if (!confirm(`Delete ${form.full_name}'s resume?`)) return;
    await api.delete(`/resumes/${openId}`);
    setOpenId(null);
    setForm(emptyForm);
    await loadList();
  }

  async function generate() {
    setGenBusy(true);
    try {
      const fd = new FormData();
      fd.append("style", "classic");
      const res = await api.post(`/resumes/${openId}/generate`, fd, { responseType: "blob" });
      downloadBlob(res.data, `${form.full_name} - Resume.pdf`);
      const { data: hist } = await api.get(`/resumes/${openId}/history`);
      setHistory(hist);
    } finally {
      setGenBusy(false);
    }
  }

  async function redownload(id) {
    const res = await api.get(`/resumes/download/${id}`, { responseType: "blob" });
    downloadBlob(res.data, `resume-${id}.pdf`);
  }

  return (
    <div className="max-w-5xl grid md:grid-cols-3 gap-6">
      <div className="md:col-span-1">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-xl font-bold text-slate-800">Resumes</h1>
          <button onClick={startNew} className="btn-primary text-sm">+ New</button>
        </div>
        <p className="text-sm text-slate-500 mb-3">{current?.name}</p>
        <div className="card overflow-hidden">
          <ul className="divide-y divide-slate-100">
            {resumes.map((r) => (
              <li key={r.id}>
                <button
                  onClick={() => openResume(r.id)}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-50 ${
                    openId === r.id ? "bg-indigo-50/40" : ""
                  }`}
                >
                  <div className="font-medium text-slate-800 text-sm">{r.full_name}</div>
                  <div className="text-xs text-slate-400">{r.email || r.phone || "—"}</div>
                </button>
              </li>
            ))}
            {resumes.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-gray-400">No resumes yet.</li>
            )}
          </ul>
        </div>
      </div>

      <div className="md:col-span-2">
        {openId ? (
          <form onSubmit={save} className="card p-5 space-y-4">
            {error && <div className="text-sm text-red-600 bg-red-50 rounded p-2">{error}</div>}

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-500 mb-1">Full name *</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Email</label>
                <input
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-500 mb-1">Location</label>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-500 mb-1">Summary</label>
                <textarea
                  rows={3}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-slate-600">Experience</label>
                <button
                  type="button"
                  onClick={() => addEntry("experience", emptyExperience)}
                  className="text-xs text-indigo-600 hover:underline"
                >
                  + Add
                </button>
              </div>
              <div className="space-y-3">
                {form.experience.map((exp, idx) => (
                  <div key={idx} className="border border-slate-200 rounded-lg p-3 space-y-2">
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input placeholder="Role" value={exp.role} onChange={(e) => updateEntry("experience", idx, "role", e.target.value)} className="border rounded-md px-2 py-1.5 text-sm" />
                      <input placeholder="Company" value={exp.company} onChange={(e) => updateEntry("experience", idx, "company", e.target.value)} className="border rounded-md px-2 py-1.5 text-sm" />
                      <input placeholder="Location" value={exp.location} onChange={(e) => updateEntry("experience", idx, "location", e.target.value)} className="border rounded-md px-2 py-1.5 text-sm" />
                      <div className="flex gap-2">
                        <input placeholder="Start" value={exp.start_date} onChange={(e) => updateEntry("experience", idx, "start_date", e.target.value)} className="w-1/2 border rounded-md px-2 py-1.5 text-sm" />
                        <input placeholder="End (blank = present)" value={exp.end_date} onChange={(e) => updateEntry("experience", idx, "end_date", e.target.value)} className="w-1/2 border rounded-md px-2 py-1.5 text-sm" />
                      </div>
                    </div>
                    <textarea placeholder="Description" rows={2} value={exp.description} onChange={(e) => updateEntry("experience", idx, "description", e.target.value)} className="w-full border rounded-md px-2 py-1.5 text-sm" />
                    <button type="button" onClick={() => removeEntry("experience", idx)} className="text-xs text-slate-400 hover:text-red-600">Remove</button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-slate-600">Education</label>
                <button
                  type="button"
                  onClick={() => addEntry("education", emptyEducation)}
                  className="text-xs text-indigo-600 hover:underline"
                >
                  + Add
                </button>
              </div>
              <div className="space-y-3">
                {form.education.map((ed, idx) => (
                  <div key={idx} className="border border-slate-200 rounded-lg p-3 space-y-2">
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input placeholder="Degree" value={ed.degree} onChange={(e) => updateEntry("education", idx, "degree", e.target.value)} className="border rounded-md px-2 py-1.5 text-sm" />
                      <input placeholder="Field" value={ed.field} onChange={(e) => updateEntry("education", idx, "field", e.target.value)} className="border rounded-md px-2 py-1.5 text-sm" />
                      <input placeholder="Institution" value={ed.institution} onChange={(e) => updateEntry("education", idx, "institution", e.target.value)} className="sm:col-span-2 border rounded-md px-2 py-1.5 text-sm" />
                      <div className="flex gap-2">
                        <input placeholder="Start year" value={ed.start_year} onChange={(e) => updateEntry("education", idx, "start_year", e.target.value)} className="w-1/2 border rounded-md px-2 py-1.5 text-sm" />
                        <input placeholder="End year" value={ed.end_year} onChange={(e) => updateEntry("education", idx, "end_year", e.target.value)} className="w-1/2 border rounded-md px-2 py-1.5 text-sm" />
                      </div>
                      <input placeholder="Score / grade" value={ed.score} onChange={(e) => updateEntry("education", idx, "score", e.target.value)} className="border rounded-md px-2 py-1.5 text-sm" />
                    </div>
                    <button type="button" onClick={() => removeEntry("education", idx)} className="text-xs text-slate-400 hover:text-red-600">Remove</button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Skills (comma-separated)</label>
                <input
                  value={form.skillsText}
                  onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                  placeholder="Python, SQL, Excel"
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Certifications (comma-separated)</label>
                <input
                  value={form.certificationsText}
                  onChange={(e) => setForm({ ...form, certificationsText: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <button disabled={busy} className="btn-primary">
                {busy ? "Saving…" : "Save"}
              </button>
              {openId !== "new" && (
                <>
                  <button
                    type="button"
                    onClick={generate}
                    disabled={genBusy}
                    className="border border-slate-300 rounded-lg px-4 py-2 text-sm font-medium hover:bg-slate-50"
                  >
                    {genBusy ? "Generating…" : "Generate & download PDF"}
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={deleteResume}
                      className="text-sm text-red-600 hover:underline ml-auto"
                    >
                      Delete
                    </button>
                  )}
                </>
              )}
            </div>

            {history.length > 0 && (
              <div className="border-t pt-3">
                <div className="text-xs font-medium text-slate-500 mb-2">Previously generated</div>
                <ul className="space-y-1">
                  {history.map((h) => (
                    <li key={h.id} className="flex items-center justify-between text-sm">
                      <span className="text-slate-500">{new Date(h.created_at).toLocaleString()}</span>
                      <button
                        type="button"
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
          </form>
        ) : (
          <div className="card p-10 text-center text-slate-400 text-sm">
            Select a resume, or click "+ New" to build one.
          </div>
        )}
      </div>
    </div>
  );
}
