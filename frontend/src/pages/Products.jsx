import { useEffect, useState } from "react";
import api from "../api/client";
import { useVertical } from "../vertical/VerticalContext";

const empty = { name: "", country: "", price: "", details: "" };

export default function Products() {
  const { currentId, current } = useVertical();
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
      await api.post("/products", { ...form, vertical_id: currentId });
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
          {current?.name} offerings — each {noun} you sell. Map leads to a
          product from the lead drawer to track interest.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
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
                : "Kyiv Medical University"
            })`}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
            className="w-full border rounded-lg px-3 py-2 mb-3 text-sm"
          />
          <input
            placeholder="Country (e.g. Georgia)"
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
            className="w-full border rounded-lg px-3 py-2 mb-3 text-sm"
          />
          <input
            placeholder="Price (e.g. ₹25L total / $4000)"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            className="w-full border rounded-lg px-3 py-2 mb-3 text-sm"
          />
          <textarea
            placeholder="Details — duration, intake, requirements…"
            rows={3}
            value={form.details}
            onChange={(e) => setForm({ ...form, details: e.target.value })}
            className="w-full border rounded-lg px-3 py-2 mb-4 text-sm"
          />
          <button disabled={busy} className="btn-primary w-full">
            {busy ? "Adding…" : "Add product"}
          </button>
        </form>

        {/* List */}
        <div className="md:col-span-2 space-y-3">
          {products.map((p) => (
            <div key={p.id} className={`card p-4 ${p.active ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-3">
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
                        {p.country}
                      </span>
                    )}
                    <span className="text-xs bg-gradient-to-r from-[#E9C767]/20 to-[#C9A227]/20 text-[#8a6d14] border border-[#C9A227]/30 rounded-full px-2 py-0.5 font-medium">
                      {p.lead_count} interested
                    </span>
                  </div>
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
                      defaultValue={p.price || ""}
                      placeholder="Price"
                      onBlur={(e) =>
                        e.target.value !== (p.price || "") &&
                        patch(p, { price: e.target.value || null })
                      }
                      className="border rounded-lg px-2 py-1.5 text-xs"
                    />
                  </div>
                  <textarea
                    defaultValue={p.details || ""}
                    placeholder="Details…"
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
        </div>
      </div>
    </div>
  );
}
