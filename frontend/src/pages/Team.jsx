import { useEffect, useState } from "react";
import api from "../api/client";
import { useVertical } from "../vertical/VerticalContext";

export default function Team() {
  const { verticals, currentId } = useVertical();
  const empty = {
    name: "",
    email: "",
    password: "",
    role: "member",
    vertical_ids: [],
    module_ids: [],
  };
  const [users, setUsers] = useState([]);
  const [modules, setModules] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data } = await api.get("/users");
    setUsers(data);
  }

  useEffect(() => {
    load();
    // Modules are admin-visible always; fetched once for this admin-only page
    api.get("/modules").then((r) => setModules(r.data));
  }, []);

  // Default new members into the vertical you're currently viewing
  useEffect(() => {
    if (currentId) setForm((f) => ({ ...f, vertical_ids: [currentId] }));
  }, [currentId]);

  function toggleFormVertical(id) {
    setForm((f) => ({
      ...f,
      vertical_ids: f.vertical_ids.includes(id)
        ? f.vertical_ids.filter((x) => x !== id)
        : [...f.vertical_ids, id],
    }));
  }

  function toggleFormModule(id) {
    setForm((f) => ({
      ...f,
      module_ids: f.module_ids.includes(id)
        ? f.module_ids.filter((x) => x !== id)
        : [...f.module_ids, id],
    }));
  }

  async function addUser(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.post("/users", form);
      setForm({ ...empty, vertical_ids: currentId ? [currentId] : [] });
      await load();
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to add user");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(u) {
    if (u.active) await api.delete(`/users/${u.id}`);
    else await api.patch(`/users/${u.id}`, { active: true });
    await load();
  }

  async function toggleUserVertical(u, vid) {
    const has = u.verticals.some((v) => v.id === vid);
    const next = has
      ? u.verticals.filter((v) => v.id !== vid).map((v) => v.id)
      : [...u.verticals.map((v) => v.id), vid];
    await api.patch(`/users/${u.id}`, { vertical_ids: next });
    await load();
  }

  async function toggleUserModule(u, mid) {
    const has = u.modules.some((m) => m.id === mid);
    const next = has
      ? u.modules.filter((m) => m.id !== mid).map((m) => m.id)
      : [...u.modules.map((m) => m.id), mid];
    await api.patch(`/users/${u.id}`, { module_ids: next });
    await load();
  }

  return (
    <div className="grid md:grid-cols-3 gap-6">
      {/* Add member */}
      <form onSubmit={addUser} className="card p-5 h-fit">
        <h2 className="font-semibold text-slate-800 mb-3">Add team member</h2>
        {error && (
          <div className="mb-3 text-sm text-red-600 bg-red-50 rounded p-2">
            {error}
          </div>
        )}
        <input
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
          className="w-full border rounded-lg px-3 py-2 mb-3 text-sm"
        />
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
          className="w-full border rounded-lg px-3 py-2 mb-3 text-sm"
        />
        <input
          type="password"
          placeholder="Temp password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
          className="w-full border rounded-lg px-3 py-2 mb-3 text-sm"
        />
        <select
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
          className="w-full border rounded-lg px-3 py-2 mb-4 text-sm"
        >
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>

        <div className="mb-4">
          <div className="text-xs font-medium text-slate-500 mb-2">
            Verticals
          </div>
          {form.role === "admin" ? (
            <p className="text-xs text-slate-400">
              Admins can access every vertical.
            </p>
          ) : (
            <div className="space-y-1.5">
              {verticals.map((v) => (
                <label
                  key={v.id}
                  className="flex items-center gap-2 text-sm text-slate-600"
                >
                  <input
                    type="checkbox"
                    checked={form.vertical_ids.includes(v.id)}
                    onChange={() => toggleFormVertical(v.id)}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: v.color }}
                  />
                  {v.name}
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="mb-4">
          <div className="text-xs font-medium text-slate-500 mb-2">
            Modules (features)
          </div>
          {form.role === "admin" ? (
            <p className="text-xs text-slate-400">
              Admins can open every module.
            </p>
          ) : (
            <div className="space-y-1.5">
              {modules.map((m) => (
                <label
                  key={m.id}
                  className="flex items-center gap-2 text-sm text-slate-600"
                >
                  <input
                    type="checkbox"
                    checked={form.module_ids.includes(m.id)}
                    onChange={() => toggleFormModule(m.id)}
                  />
                  {m.name}
                </label>
              ))}
            </div>
          )}
        </div>

        <button disabled={busy} className="btn-primary w-full">
          {busy ? "Adding…" : "Add member"}
        </button>
      </form>

      {/* List */}
      <div className="md:col-span-2 card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Verticals</th>
              <th className="px-4 py-3">Modules</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-slate-100 align-top">
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-800">{u.name}</div>
                  <div className="text-xs text-slate-400">{u.email}</div>
                </td>
                <td className="px-4 py-3 capitalize">{u.role}</td>
                <td className="px-4 py-3">
                  {u.role === "admin" ? (
                    <span className="text-xs text-slate-400">All</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {verticals.map((v) => {
                        const on = u.verticals.some((x) => x.id === v.id);
                        return (
                          <button
                            key={v.id}
                            onClick={() => toggleUserVertical(u, v.id)}
                            className={`text-xs px-2 py-0.5 rounded-full border transition ${
                              on
                                ? "text-white border-transparent"
                                : "text-slate-400 border-slate-200 hover:border-slate-300"
                            }`}
                            style={on ? { backgroundColor: v.color } : {}}
                            title={on ? `Remove ${v.name}` : `Add ${v.name}`}
                          >
                            {v.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  {u.role === "admin" ? (
                    <span className="text-xs text-slate-400">All</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {modules.map((m) => {
                        const on = u.modules.some((x) => x.id === m.id);
                        return (
                          <button
                            key={m.id}
                            onClick={() => toggleUserModule(u, m.id)}
                            className={`text-xs px-2 py-0.5 rounded-full border transition ${
                              on
                                ? "bg-slate-800 text-white border-transparent"
                                : "text-slate-400 border-slate-200 hover:border-slate-300"
                            }`}
                            title={on ? `Remove ${m.name}` : `Enable ${m.name}`}
                          >
                            {m.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={u.active ? "text-green-600" : "text-slate-400"}>
                    {u.active ? "active" : "disabled"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleActive(u)}
                    className="text-xs text-slate-500 hover:text-indigo-600"
                  >
                    {u.active ? "Disable" : "Enable"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
