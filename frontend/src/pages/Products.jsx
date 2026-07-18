import { useEffect, useState } from "react";
import api from "../api/client";
import { useVertical } from "../vertical/VerticalContext";

const empty = {
  name: "",
  country: "",
  city: "",
  fee_currency: "USD",
  tuition_fee: "",
  mess_fee: "",
  hostel_fee: "",
  otc_fee: "",
  counselling_fee: "",
  recognised_by: "",
  details: "",
};

// The fee fields shown as editable number inputs (label → key + suffix)
const FEE_FIELDS = [
  { key: "tuition_fee", label: "Tuition", per: "/yr" },
  { key: "mess_fee", label: "Mess", per: "/yr" },
  { key: "hostel_fee", label: "Hostel", per: "/yr" },
  { key: "otc_fee", label: "OTC", per: "one-time" },
  { key: "counselling_fee", label: "Counselling", per: "one-time" },
];

function num(v) {
  if (v === "" || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Indicative INR conversion (mirror of the brochure) so budget filtering works
// across USD/EUR/RUB colleges on one scale.
const INR_RATE = { USD: 90, EUR: 98, RUB: 1.05, INR: 1 };

function courseYears(p) {
  if (p.duration_months) return Math.max(1, Math.round(p.duration_months / 12));
  return 6;
}

// Approx full-course cost in ₹ lakh: recurring × years + one-time charges.
function fullCourseLakh(p) {
  const rate = INR_RATE[p.fee_currency] ?? 1;
  const recurring =
    (p.tuition_fee || 0) + (p.mess_fee || 0) + (p.hostel_fee || 0) + (p.fmge_exam_fee || 0);
  const oneTime = (p.otc_fee || 0) + (p.counselling_fee || 0) + (p.trc_fee || 0);
  const total = recurring * courseYears(p) + oneTime;
  if (!total) return null;
  return (total * rate) / 100000;
}

// Authenticated thumbnail: <img> can't send the Bearer token, so fetch a blob.
function AuthImg({ src, version, className, alt }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let objUrl = null;
    let cancelled = false;
    api
      .get(src, { responseType: "blob" })
      .then((res) => {
        if (cancelled) return;
        objUrl = URL.createObjectURL(res.data);
        setUrl(objUrl);
      })
      .catch(() => setUrl(null));
    return () => {
      cancelled = true;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [src, version]);
  if (!url) return null;
  return <img src={url} className={className} alt={alt || ""} />;
}

// Upload/replace/remove one product image (logo or campus photo)
function ImageSlot({ product, kind, label, onChanged }) {
  const [busy, setBusy] = useState(false);
  const current = kind === "logo" ? product.logo_path : product.photo_path;

  async function upload(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      alert("Image too large (max 4MB)");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      await api.post(`/products/${product.id}/image/${kind}`, fd);
      onChanged();
    } catch (err) {
      alert(err?.response?.data?.detail || "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Remove ${label.toLowerCase()}?`)) return;
    setBusy(true);
    try {
      await api.delete(`/products/${product.id}/image/${kind}`);
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide w-12 shrink-0">
        {label}
      </span>
      {current ? (
        <>
          <AuthImg
            src={`/products/${product.id}/image/${kind}`}
            version={current}
            className={
              kind === "logo"
                ? "h-8 w-8 object-contain bg-white border rounded"
                : "h-8 w-14 object-cover border rounded"
            }
            alt={label}
          />
          <label className="text-[11px] text-indigo-600 hover:underline cursor-pointer">
            {busy ? "…" : "Replace"}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload} disabled={busy} />
          </label>
          <button onClick={remove} disabled={busy} className="text-[11px] text-red-500 hover:underline">
            Remove
          </button>
        </>
      ) : (
        <label className="text-[11px] text-slate-500 border border-dashed border-slate-300 rounded px-2 py-1 hover:border-indigo-400 hover:text-indigo-600 cursor-pointer">
          {busy ? "Uploading…" : `+ ${label}`}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload} disabled={busy} />
        </label>
      )}
    </div>
  );
}

// Budget bands on the 6-year INR cost
const BUDGET_BANDS = [
  { key: "u25", label: "Under ₹25L", test: (l) => l != null && l < 25 },
  { key: "25-40", label: "₹25–40L", test: (l) => l != null && l >= 25 && l < 40 },
  { key: "40-60", label: "₹40–60L", test: (l) => l != null && l >= 40 && l < 60 },
  { key: "o60", label: "Over ₹60L", test: (l) => l != null && l >= 60 },
];

export default function Products() {
  const { currentId, current } = useVertical();
  const isMbbs = current?.slug === "mbbs";
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState([]); // product ids for brochure
  const [studentName, setStudentName] = useState("");
  const [phone, setPhone] = useState("");
  const [generating, setGenerating] = useState(false);
  const [filterCountry, setFilterCountry] = useState("");
  const [filterBudget, setFilterBudget] = useState("");

  const countries = [
    ...new Set(products.map((p) => p.country).filter(Boolean)),
  ].sort();

  const band = BUDGET_BANDS.find((b) => b.key === filterBudget);
  const visibleProducts = products.filter((p) => {
    if (filterCountry && p.country !== filterCountry) return false;
    if (band && !band.test(fullCourseLakh(p))) return false;
    return true;
  });

  function toggleSelect(id) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function downloadBrochure() {
    if (selected.length === 0) return;
    setGenerating(true);
    try {
      const res = await api.post(
        "/counselling/brochure",
        {
          product_ids: selected,
          student_name: studentName || null,
          phone: phone || null,
        },
        { params: { vertical_id: currentId }, responseType: "blob" }
      );
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `MBBS_Brochure_${(studentName || "student").replace(
        /\s+/g,
        "_"
      )}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Failed to generate brochure");
    } finally {
      setGenerating(false);
    }
  }

  const noun = current?.slug === "careers" ? "visa type" : "university";

  async function load() {
    if (!currentId) return;
    const { data } = await api.get("/products", {
      params: { include_inactive: true },
    });
    setProducts(data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  async function addProduct(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const payload = {
        vertical_id: currentId,
        name: form.name,
        country: form.country || null,
        city: form.city || null,
        fee_currency: form.fee_currency || "USD",
        recognised_by: form.recognised_by || null,
        details: form.details || null,
        tuition_fee: num(form.tuition_fee),
        mess_fee: num(form.mess_fee),
        hostel_fee: num(form.hostel_fee),
        otc_fee: num(form.otc_fee),
        counselling_fee: num(form.counselling_fee),
      };
      await api.post("/products", payload);
      setForm(empty);
      await load();
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to add product");
    } finally {
      setBusy(false);
    }
  }

  async function patch(p, body) {
    await api.patch(`/products/${p.id}`, body);
    await load();
  }

  async function remove(p) {
    if (
      !confirm(
        `Delete "${p.name}"? ${p.lead_count} lead(s) will be detached from it.`
      )
    )
      return;
    await api.delete(`/products/${p.id}`);
    await load();
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-xl font-bold text-slate-800">Products</h1>
        <p className="text-sm text-slate-500">
          {current?.name} offerings — each {noun} you sell.
          {isMbbs && " Fee breakdown feeds the MBBS Guide cost calculator."}{" "}
          Map leads to a product from the lead drawer to track interest.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Add */}
        <form onSubmit={addProduct} className="card p-5 h-fit">
          <h2 className="font-semibold text-slate-800 mb-3 capitalize">
            Add {noun}
          </h2>
          {error && (
            <div className="mb-3 text-sm text-red-600 bg-red-50 rounded p-2">
              {error}
            </div>
          )}
          <input
            placeholder={`Name * (e.g. ${
              current?.slug === "careers"
                ? "Work Visa — Germany"
                : "European University, Georgia"
            })`}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
            className="w-full border rounded-lg px-3 py-2 mb-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-2 mb-3">
            <input
              placeholder="Country"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm"
            />
            <input
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm"
            />
          </div>

          {isMbbs && (
            <>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-medium text-slate-500">
                  Fees in
                </span>
                <select
                  value={form.fee_currency}
                  onChange={(e) =>
                    setForm({ ...form, fee_currency: e.target.value })
                  }
                  className="border rounded-lg px-2 py-1 text-xs"
                >
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {FEE_FIELDS.map((f) => (
                  <div key={f.key}>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      {f.label} <span className="opacity-70">{f.per}</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form[f.key]}
                      onChange={(e) =>
                        setForm({ ...form, [f.key]: e.target.value })
                      }
                      className="w-full border rounded-lg px-2 py-1.5 text-sm"
                    />
                  </div>
                ))}
              </div>
              <input
                placeholder="Recognised by (e.g. NMC, WHO, ECFMG)"
                value={form.recognised_by}
                onChange={(e) =>
                  setForm({ ...form, recognised_by: e.target.value })
                }
                className="w-full border rounded-lg px-3 py-2 mb-3 text-sm"
              />
            </>
          )}

          <textarea
            placeholder="Details / notes…"
            rows={2}
            value={form.details}
            onChange={(e) => setForm({ ...form, details: e.target.value })}
            className="w-full border rounded-lg px-3 py-2 mb-4 text-sm"
          />
          <button disabled={busy} className="btn-primary w-full">
            {busy ? "Adding…" : "Add product"}
          </button>
        </form>

        {/* List */}
        <div className="lg:col-span-2 space-y-3">
          {isMbbs && (
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <select
                value={filterCountry}
                onChange={(e) => setFilterCountry(e.target.value)}
                className="border rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="">All countries</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={filterBudget}
                onChange={(e) => setFilterBudget(e.target.value)}
                className="border rounded-lg px-3 py-2 text-sm bg-white"
                title="Filter by approximate 6-year total cost (₹)"
              >
                <option value="">Any budget (6-yr cost)</option>
                {BUDGET_BANDS.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.label}
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-400">
                {visibleProducts.length} of {products.length}
              </span>
              {(filterCountry || filterBudget) && (
                <button
                  onClick={() => {
                    setFilterCountry("");
                    setFilterBudget("");
                  }}
                  className="text-xs text-indigo-600 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          )}
          {visibleProducts.map((p) => (
            <div
              key={p.id}
              className={`card p-4 ${p.active ? "" : "opacity-60"} ${
                selected.includes(p.id) ? "ring-2 ring-[#C9A227]" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                {isMbbs && (
                  <input
                    type="checkbox"
                    checked={selected.includes(p.id)}
                    onChange={() => toggleSelect(p.id)}
                    title="Add to brochure"
                    className="mt-1 rounded text-[#C9A227] focus:ring-[#C9A227] shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      defaultValue={p.name}
                      onBlur={(e) =>
                        e.target.value.trim() &&
                        e.target.value !== p.name &&
                        patch(p, { name: e.target.value.trim() })
                      }
                      className="font-semibold text-slate-800 border border-transparent hover:border-slate-200 rounded px-1 py-0.5 text-sm min-w-0 flex-1"
                    />
                    {p.country && (
                      <span className="text-xs bg-slate-100 text-slate-600 rounded-full px-2 py-0.5">
                        {p.city ? `${p.city}, ` : ""}
                        {p.country}
                      </span>
                    )}
                    <span className="text-xs bg-gradient-to-r from-[#E9C767]/20 to-[#C9A227]/20 text-[#8a6d14] border border-[#C9A227]/30 rounded-full px-2 py-0.5 font-medium">
                      {p.lead_count} interested
                    </span>
                    {isMbbs && fullCourseLakh(p) != null && (
                      <span className="text-xs bg-blue-50 text-blue-700 border border-blue-100 rounded-full px-2 py-0.5 font-medium">
                        ~₹{fullCourseLakh(p).toFixed(1)}L / 6yr
                      </span>
                    )}
                  </div>

                  {/* Location */}
                  <div className="grid sm:grid-cols-2 gap-2 mt-2">
                    <input
                      defaultValue={p.country || ""}
                      placeholder="Country"
                      onBlur={(e) =>
                        e.target.value !== (p.country || "") &&
                        patch(p, { country: e.target.value || null })
                      }
                      className="border rounded-lg px-2 py-1.5 text-xs"
                    />
                    <input
                      defaultValue={p.city || ""}
                      placeholder="City"
                      onBlur={(e) =>
                        e.target.value !== (p.city || "") &&
                        patch(p, { city: e.target.value || null })
                      }
                      className="border rounded-lg px-2 py-1.5 text-xs"
                    />
                  </div>

                  {/* Brochure imagery: logo + campus photo */}
                  {isMbbs && (
                    <div className="flex flex-wrap items-center gap-4 mt-2">
                      <ImageSlot product={p} kind="logo" label="Logo" onChanged={load} />
                      <ImageSlot product={p} kind="photo" label="Photo" onChanged={load} />
                    </div>
                  )}

                  {/* Fee breakdown — editable inline */}
                  {isMbbs && (
                    <div className="mt-2 bg-slate-50 rounded-lg p-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                          Fee breakdown
                        </span>
                        <select
                          defaultValue={p.fee_currency || "USD"}
                          onChange={(e) =>
                            patch(p, { fee_currency: e.target.value })
                          }
                          className="border rounded px-1 py-0.5 text-[10px] bg-white"
                        >
                          <option value="USD">USD ($)</option>
                          <option value="INR">INR (₹)</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                        {FEE_FIELDS.map((f) => (
                          <div key={f.key}>
                            <label className="block text-[9px] text-slate-400 mb-0.5">
                              {f.label}
                              <span className="opacity-60"> {f.per}</span>
                            </label>
                            <input
                              type="number"
                              min="0"
                              defaultValue={p[f.key] ?? ""}
                              onBlur={(e) => {
                                const v = num(e.target.value);
                                if (v !== (p[f.key] ?? null))
                                  patch(p, { [f.key]: v });
                              }}
                              className="w-full border rounded px-1.5 py-1 text-xs bg-white"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <textarea
                    defaultValue={p.details || ""}
                    placeholder="Details / notes…"
                    rows={1}
                    onBlur={(e) =>
                      e.target.value !== (p.details || "") &&
                      patch(p, { details: e.target.value || null })
                    }
                    className="w-full border rounded-lg px-2 py-1.5 text-xs mt-2"
                  />
                </div>
                <div className="flex flex-col gap-1 text-right shrink-0">
                  <button
                    onClick={() => patch(p, { active: !p.active })}
                    className="text-xs text-slate-500 hover:text-indigo-600"
                  >
                    {p.active ? "Archive" : "Restore"}
                  </button>
                  <button
                    onClick={() => remove(p)}
                    className="text-xs text-slate-400 hover:text-red-600"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
          {products.length === 0 && (
            <div className="card p-10 text-center text-slate-400 text-sm">
              No products yet in {current?.name}. Add your first {noun} on the
              left.
            </div>
          )}
          {products.length > 0 && visibleProducts.length === 0 && (
            <div className="card p-8 text-center text-slate-400 text-sm">
              No {noun}s match this country/budget filter.
            </div>
          )}
        </div>
      </div>

      {/* Spacer so the fixed brochure bar doesn't cover the last product cards */}
      {isMbbs && selected.length > 0 && <div className="h-24" />}

      {/* Brochure builder — sticky bar when colleges are selected */}
      {isMbbs && selected.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white rounded-2xl shadow-2xl px-4 py-3 flex items-center gap-3 flex-wrap max-w-[95vw]">
          <span className="text-sm font-semibold whitespace-nowrap">
            🎓 {selected.length} college{selected.length > 1 ? "s" : ""} selected
          </span>
          <input
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Student name (optional)"
            autoComplete="off"
            name="brochure_student_name"
            className="bg-white text-slate-900 placeholder-slate-400 border border-white/40 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#29ABE2]/60 w-40"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Contact phone (optional)"
            autoComplete="off"
            name="brochure_phone"
            className="bg-white text-slate-900 placeholder-slate-400 border border-white/40 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#29ABE2]/60 w-40"
          />
          <button
            onClick={downloadBrochure}
            disabled={generating}
            className="bg-gradient-to-r from-[#E9C767] to-[#C9A227] text-slate-900 rounded-lg px-4 py-1.5 text-sm font-semibold hover:brightness-105 disabled:opacity-50 whitespace-nowrap"
          >
            {generating ? "Generating…" : "Download PDF"}
          </button>
          <button
            onClick={() => setSelected([])}
            className="text-slate-400 hover:text-white text-sm px-1"
            title="Clear selection"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
