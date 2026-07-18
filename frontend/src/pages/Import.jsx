import { useEffect, useState } from "react";
import api from "../api/client";
import { useVertical } from "../vertical/VerticalContext";

const MBBS_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "alt_phone", label: "Alternative Number" },
  { key: "company", label: "Company" },
  { key: "source", label: "Source" },
  { key: "location", label: "Location" },
  { key: "neet_score", label: "NEET Score" },
  { key: "neet_exam_year", label: "NEET Exam Year" },
  { key: "preferred_countries", label: "Preferred Countries" },
  { key: "budget", label: "Budget" },
  { key: "notes", label: "Notes" },
];

const CAREERS_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "age", label: "Age" },
  { key: "qualification", label: "Qualification" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "profile", label: "Profile" },
  { key: "location", label: "Location" },
  { key: "preferred_countries", label: "Preferred Countries" },
  { key: "notes", label: "Remarks" },
];

function fieldsFor(slug) {
  return slug === "careers" ? CAREERS_FIELDS : MBBS_FIELDS;
}

// Guess a column for a field by fuzzy name match
function guess(columns, field) {
  const hints = {
    name: ["name", "full name", "lead", "contact"],
    email: ["email", "e-mail", "mail"],
    phone: ["phone", "mobile", "number", "contact no", "whatsapp"],
    alt_phone: ["alt", "alternative", "second phone"],
    company: ["company", "org", "organisation", "organization", "business"],
    source: ["source", "channel", "campaign", "platform"],
    location: ["location", "city", "address", "state", "region", "country"],
    neet_score: ["neet score", "score", "marks", "neet"],
    neet_exam_year: ["neet year", "exam year", "year", "batch"],
    preferred_countries: ["preferred", "country", "countries", "destinations"],
    budget: ["budget", "finance", "cost", "fee"],
    age: ["age", "dob", "date of birth"],
    experience: ["experience", "exp", "years"],
    qualification: ["qualification", "education", "degree", "qual"],
    profile: ["profile", "role", "designation", "position"],
    notes: ["remark", "note", "notes", "comment", "message"],
  };
  const lc = columns.map((c) => c.toLowerCase());
  for (const h of hints[field] || []) {
    const i = lc.findIndex((c) => c.includes(h));
    if (i !== -1) return columns[i];
  }
  return "";
}

export default function Import() {
  const { currentId, current } = useVertical();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [mapping, setMapping] = useState({});
  const [source, setSource] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [members, setMembers] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const FIELDS = fieldsFor(current?.slug);

  useEffect(() => {
    if (!currentId) return;
    setAssignedTo("");
    api
      .get("/users", { params: { vertical_id: currentId } })
      .then((r) => setMembers(r.data));
  }, [currentId]);

  async function doPreview(e) {
    e.preventDefault();
    if (!file) return;
    setError("");
    setResult(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post("/import/preview", fd);
      setPreview(data);
      const m = {};
      FIELDS.forEach((f) => (m[f.key] = guess(data.columns, f.key)));
      setMapping(m);
    } catch (err) {
      setError(err?.response?.data?.detail || "Preview failed");
    } finally {
      setBusy(false);
    }
  }

  async function doCommit() {
    if (!mapping.name) {
      setError("Map the Name field before importing.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const clean = Object.fromEntries(
        Object.entries(mapping).filter(([, v]) => v)
      );
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mapping", JSON.stringify(clean));
      fd.append("vertical_id", currentId);
      if (source) fd.append("source", source);
      if (assignedTo) fd.append("assigned_to", assignedTo);
      const { data } = await api.post("/import/commit", fd);
      setResult(data);
      setPreview(null);
    } catch (err) {
      setError(err?.response?.data?.detail || "Import failed");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setFile(null);
    setPreview(null);
    setResult(null);
    setMapping({});
    setError("");
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-bold text-gray-800 mb-1">Import Leads</h1>
      <p className="text-gray-500 text-sm mb-4">
        Upload an Excel file (.xlsx), map the columns, and import. Duplicates by
        email or phone are skipped automatically.
      </p>

      {current && (
        <div className="mb-5 flex items-center gap-2 text-sm bg-indigo-50 border border-indigo-100 text-indigo-800 rounded-lg px-3 py-2">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: current.color }}
          />
          Importing into <b>{current.name}</b>. Switch vertical in the sidebar to
          change this.
        </div>
      )}

      {error && (
        <div className="mb-4 text-sm text-red-600 bg-red-50 rounded p-3">
          {error}
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="bg-white rounded-xl shadow p-5">
          <h2 className="font-semibold text-green-700 mb-2">Import complete</h2>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>Rows read: {result.total_rows}</li>
            <li className="text-green-700">Created: {result.created}</li>
            <li className="text-amber-600">
              Skipped duplicates: {result.skipped_duplicates}
            </li>
          </ul>
          <button
            onClick={reset}
            className="mt-4 bg-indigo-600 text-white rounded-md px-4 py-2 text-sm font-medium hover:bg-indigo-700"
          >
            Import another file
          </button>
        </div>
      )}

      {/* Step 1: upload */}
      {!preview && !result && (
        <form onSubmit={doPreview} className="bg-white rounded-xl shadow p-5">
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={(e) => setFile(e.target.files[0])}
            className="block text-sm mb-4"
          />
          <button
            disabled={!file || busy}
            className="bg-indigo-600 text-white rounded-md px-4 py-2 text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy ? "Reading…" : "Preview columns"}
          </button>
        </form>
      )}

      {/* Step 2: map + commit */}
      {preview && (
        <div className="bg-white rounded-xl shadow p-5">
          <p className="text-sm text-gray-500 mb-4">
            Found <b>{preview.total_rows}</b> rows and{" "}
            <b>{preview.columns.length}</b> columns. Match each lead field to a
            column:
          </p>

          <div className="grid sm:grid-cols-2 gap-3 mb-5">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <label className="block text-xs text-gray-500 mb-1">
                  {f.label}
                  {f.required && <span className="text-red-500"> *</span>}
                </label>
                <select
                  value={mapping[f.key] || ""}
                  onChange={(e) =>
                    setMapping({ ...mapping, [f.key]: e.target.value })
                  }
                  className="w-full border rounded-md px-3 py-2 text-sm"
                >
                  <option value="">— skip —</option>
                  {preview.columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-3 mb-5 border-t pt-4">
            <div>
              <label className="block text-xs text-gray-500 mb-1">
                Default source (if column not mapped)
              </label>
              <input
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g. Meta Ads"
                className="w-full border rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">
                Assign all to
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm"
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
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={doCommit}
              disabled={busy}
              className="bg-indigo-600 text-white rounded-md px-4 py-2 text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? "Importing…" : `Import ${preview.total_rows} rows`}
            </button>
            <button
              onClick={reset}
              className="text-gray-500 text-sm hover:text-gray-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
