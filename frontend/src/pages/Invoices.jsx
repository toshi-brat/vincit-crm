import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useVertical } from "../vertical/VerticalContext";

const STATUS_STYLE = {
  draft: "bg-slate-100 text-slate-600",
  sent: "bg-blue-50 text-blue-700",
  paid: "bg-green-50 text-green-700",
  overdue: "bg-red-50 text-red-600",
  cancelled: "bg-slate-100 text-slate-400 line-through",
};

function money(n, currency) {
  const v = Number(n || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency || ""} ${v}`.trim();
}

const emptyForm = {
  lead_id: "",
  client_name: "",
  client_email: "",
  client_phone: "",
  client_address: "",
  due_date: "",
  currency: "INR",
  tax_percent: 0,
  notes: "",
  lines: [{ description: "", quantity: 1, unit_price: 0 }],
};

export default function Invoices() {
  const { user } = useAuth();
  const { currentId, current } = useVertical();
  const isAdmin = user?.role === "admin";
  const [searchParams, setSearchParams] = useSearchParams();

  const [invoices, setInvoices] = useState([]);
  const [wonLeads, setWonLeads] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [payForm, setPayForm] = useState({ amount: "", paid_on: "", method: "bank", reference: "" });

  async function loadInvoices() {
    if (!currentId) return;
    const { data } = await api.get("/invoices", { params: { vertical_id: currentId } });
    setInvoices(data);
  }

  async function loadWonLeads() {
    if (!currentId) return;
    const { data: stages } = await api.get("/stages");
    const wonStageIds = stages.filter((s) => s.is_won).map((s) => s.id);
    const results = await Promise.all(
      wonStageIds.map((sid) => api.get("/leads", { params: { stage_id: sid, limit: 500 } }))
    );
    const merged = results.flatMap((r) => r.data);
    const seen = new Set();
    setWonLeads(merged.filter((l) => (seen.has(l.id) ? false : seen.add(l.id))));
  }

  useEffect(() => {
    loadInvoices();
    loadWonLeads();
    setOpenId(null);
    setDetail(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  // Deep-link from a lead's "Create invoice" button: /invoices?lead_id=<id>
  useEffect(() => {
    const leadId = searchParams.get("lead_id");
    if (!leadId || !currentId) return;
    api.get(`/leads/${leadId}`).then(({ data: lead }) => {
      setForm((f) => ({
        ...f,
        lead_id: String(lead.id),
        client_name: lead.name,
        client_email: lead.email || "",
        client_phone: lead.phone || "",
      }));
      setShowForm(true);
    });
    searchParams.delete("lead_id");
    setSearchParams(searchParams, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, currentId]);

  async function openInvoice(id) {
    setOpenId(id);
    const { data } = await api.get(`/invoices/${id}`);
    setDetail(data);
    setPayForm({ amount: "", paid_on: new Date().toISOString().slice(0, 10), method: "bank", reference: "" });
  }

  function pickLead(leadId) {
    const lead = wonLeads.find((l) => l.id === Number(leadId));
    setForm((f) => ({
      ...f,
      lead_id: leadId,
      client_name: lead ? lead.name : f.client_name,
      client_email: lead?.email || f.client_email,
      client_phone: lead?.phone || f.client_phone,
    }));
  }

  function updateLine(idx, key, value) {
    setForm((f) => {
      const lines = [...f.lines];
      lines[idx] = { ...lines[idx], [key]: value };
      return { ...f, lines };
    });
  }

  function addLine() {
    setForm((f) => ({ ...f, lines: [...f.lines, { description: "", quantity: 1, unit_price: 0 }] }));
  }

  function removeLine(idx) {
    setForm((f) => ({ ...f, lines: f.lines.filter((_, i) => i !== idx) }));
  }

  async function createInvoice(e) {
    e.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      const payload = {
        vertical_id: currentId,
        lead_id: form.lead_id ? Number(form.lead_id) : null,
        client_name: form.client_name || undefined,
        client_email: form.client_email || undefined,
        client_phone: form.client_phone || undefined,
        client_address: form.client_address || undefined,
        due_date: form.due_date || undefined,
        currency: form.currency,
        tax_percent: Number(form.tax_percent) || 0,
        notes: form.notes || undefined,
        lines: form.lines
          .filter((l) => l.description.trim())
          .map((l) => ({
            description: l.description,
            quantity: Number(l.quantity) || 1,
            unit_price: Number(l.unit_price) || 0,
          })),
      };
      const { data } = await api.post("/invoices", payload);
      setForm(emptyForm);
      setShowForm(false);
      await loadInvoices();
      await openInvoice(data.id);
    } catch (err) {
      setFormError(err?.response?.data?.detail || "Failed to create invoice");
    } finally {
      setBusy(false);
    }
  }

  async function recordPayment(e) {
    e.preventDefault();
    if (!payForm.amount || !payForm.paid_on) return;
    const { data } = await api.post(`/invoices/${openId}/payments`, {
      amount: Number(payForm.amount),
      paid_on: payForm.paid_on,
      method: payForm.method,
      reference: payForm.reference || undefined,
    });
    setDetail(data);
    setPayForm({ amount: "", paid_on: new Date().toISOString().slice(0, 10), method: "bank", reference: "" });
    await loadInvoices();
  }

  async function removePayment(paymentId) {
    const { data } = await api.delete(`/invoices/${openId}/payments/${paymentId}`);
    setDetail(data);
    await loadInvoices();
  }

  async function setStatus(status) {
    const { data } = await api.patch(`/invoices/${openId}`, { status });
    setDetail(data);
    await loadInvoices();
  }

  async function deleteInvoice() {
    if (!confirm(`Delete invoice ${detail.number}? This cannot be undone.`)) return;
    await api.delete(`/invoices/${openId}`);
    setOpenId(null);
    setDetail(null);
    await loadInvoices();
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between no-print">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Invoices</h1>
          <p className="text-sm text-slate-500">{current?.name}</p>
        </div>
        <button onClick={() => setShowForm((v) => !v)} className="btn-primary">
          {showForm ? "Close" : "+ New invoice"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={createInvoice} className="card p-5 no-print space-y-3">
          {formError && (
            <div className="text-sm text-red-600 bg-red-50 rounded p-2">{formError}</div>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Prefill from won lead (optional)
              </label>
              <select
                value={form.lead_id}
                onChange={(e) => pickLead(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              >
                <option value="">— none —</option>
                {wonLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Client name *</label>
              <input
                required
                value={form.client_name}
                onChange={(e) => setForm({ ...form, client_name: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Email</label>
              <input
                value={form.client_email}
                onChange={(e) => setForm({ ...form, client_email: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Phone</label>
              <input
                value={form.client_phone}
                onChange={(e) => setForm({ ...form, client_phone: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-500 mb-1">Billing address</label>
              <input
                value={form.client_address}
                onChange={(e) => setForm({ ...form, client_address: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-2">Line items</label>
            <div className="space-y-2">
              {form.lines.map((line, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    placeholder="Description"
                    value={line.description}
                    onChange={(e) => updateLine(idx, "description", e.target.value)}
                    className="flex-1 border rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Qty"
                    value={line.quantity}
                    onChange={(e) => updateLine(idx, "quantity", e.target.value)}
                    className="w-20 border rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Unit price"
                    value={line.unit_price}
                    onChange={(e) => updateLine(idx, "unit_price", e.target.value)}
                    className="w-32 border rounded-lg px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => removeLine(idx)}
                    className="text-slate-400 hover:text-red-600 px-2"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addLine}
              className="mt-2 text-xs text-indigo-600 hover:underline"
            >
              + Add line
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              >
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Tax %</label>
              <input
                type="number"
                step="any"
                value={form.tax_percent}
                onChange={(e) => setForm({ ...form, tax_percent: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Due date</label>
              <input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <button disabled={busy} className="btn-primary">
            {busy ? "Creating…" : "Create invoice"}
          </button>
        </form>
      )}

      <div className="card overflow-hidden no-print">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="px-4 py-3">Number</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr
                key={inv.id}
                onClick={() => openInvoice(inv.id)}
                className={`border-t border-slate-100 hover:bg-slate-50 cursor-pointer ${
                  openId === inv.id ? "bg-indigo-50/40" : ""
                }`}
              >
                <td className="px-4 py-3 font-medium text-slate-700">{inv.number}</td>
                <td className="px-4 py-3 text-slate-600">{inv.client_name}</td>
                <td className="px-4 py-3 text-slate-500">{inv.due_date || "—"}</td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${STATUS_STYLE[inv.status] || ""}`}
                  >
                    {inv.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-slate-700">
                  {money(inv.total, inv.currency)}
                </td>
                <td className="px-4 py-3 text-right font-medium text-slate-800">
                  {money(inv.balance_due, inv.currency)}
                </td>
              </tr>
            ))}
            {invoices.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                  No invoices yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="card p-8 print-area">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-800">Vincit Pathfinders</h2>
              <p className="text-sm text-slate-500">Invoice {detail.number}</p>
            </div>
            <div className="text-right">
              <span
                className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full capitalize ${STATUS_STYLE[detail.status] || ""}`}
              >
                {detail.status}
              </span>
              <div className="text-xs text-slate-400 mt-1">
                Issued {detail.issue_date}
                {detail.due_date && ` · Due ${detail.due_date}`}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 mb-6 text-sm">
            <div>
              <div className="text-xs text-slate-400 mb-1">Bill to</div>
              <div className="font-medium text-slate-800">{detail.client_name}</div>
              {detail.client_email && <div className="text-slate-500">{detail.client_email}</div>}
              {detail.client_phone && <div className="text-slate-500">{detail.client_phone}</div>}
              {detail.client_address && (
                <div className="text-slate-500 whitespace-pre-wrap">{detail.client_address}</div>
              )}
            </div>
          </div>

          <table className="w-full text-sm mb-4">
            <thead className="text-left text-xs text-slate-400 uppercase tracking-wide border-b">
              <tr>
                <th className="py-2">Description</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Unit price</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {detail.lines.map((l) => (
                <tr key={l.id} className="border-b border-slate-50">
                  <td className="py-2">{l.description}</td>
                  <td className="py-2 text-right">{l.quantity}</td>
                  <td className="py-2 text-right">{money(l.unit_price, detail.currency)}</td>
                  <td className="py-2 text-right">{money(l.amount, detail.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end mb-6">
            <div className="w-56 text-sm space-y-1">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>{money(detail.subtotal, detail.currency)}</span>
              </div>
              {detail.tax_percent > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Tax ({detail.tax_percent}%)</span>
                  <span>{money(detail.tax_amount, detail.currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-slate-800 border-t pt-1">
                <span>Total</span>
                <span>{money(detail.total, detail.currency)}</span>
              </div>
              <div className="flex justify-between text-green-600">
                <span>Paid</span>
                <span>{money(detail.paid_total, detail.currency)}</span>
              </div>
              <div className="flex justify-between font-semibold text-slate-800">
                <span>Balance due</span>
                <span>{money(detail.balance_due, detail.currency)}</span>
              </div>
            </div>
          </div>

          {detail.notes && (
            <p className="text-sm text-slate-500 mb-6 whitespace-pre-wrap">{detail.notes}</p>
          )}

          {detail.payments.length > 0 && (
            <div className="mb-6">
              <div className="text-xs font-medium text-slate-500 mb-2">Payments</div>
              <ul className="space-y-1 text-sm">
                {detail.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between">
                    <span className="text-slate-600">
                      {p.paid_on} · {p.method}
                      {p.reference && ` · ${p.reference}`}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-slate-800">{money(p.amount, detail.currency)}</span>
                      {isAdmin && (
                        <button
                          onClick={() => removePayment(p.id)}
                          className="no-print text-xs text-slate-400 hover:text-red-600"
                        >
                          remove
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="no-print border-t pt-4 flex flex-wrap items-center gap-2">
            <button onClick={() => window.print()} className="btn-primary">
              Print / Save as PDF
            </button>
            {detail.status === "draft" && (
              <button
                onClick={() => setStatus("sent")}
                className="text-sm text-indigo-600 hover:underline"
              >
                Mark as sent
              </button>
            )}
            {detail.status !== "cancelled" && detail.balance_due > 0 && (
              <button
                onClick={() => setStatus("cancelled")}
                className="text-sm text-slate-500 hover:underline"
              >
                Cancel invoice
              </button>
            )}
            {isAdmin && (
              <button
                onClick={deleteInvoice}
                className="text-sm text-red-600 hover:underline ml-auto"
              >
                Delete
              </button>
            )}
          </div>

          {detail.balance_due > 0 && detail.status !== "cancelled" && (
            <form
              onSubmit={recordPayment}
              className="no-print mt-4 border-t pt-4 flex flex-wrap items-end gap-2"
            >
              <div>
                <label className="block text-xs text-slate-500 mb-1">Amount</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  className="w-28 border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={payForm.paid_on}
                  onChange={(e) => setPayForm({ ...payForm, paid_on: e.target.value })}
                  className="border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Method</label>
                <select
                  value={payForm.method}
                  onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
                  className="border rounded-lg px-3 py-2 text-sm"
                >
                  <option value="bank">Bank</option>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Reference</label>
                <input
                  value={payForm.reference}
                  onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
                  className="border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <button className="btn-primary">Record payment</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
