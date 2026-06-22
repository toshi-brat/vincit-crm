import { useEffect, useState } from "react";
import api from "../api/client";

const empty = { name: "", email: "", password: "", role: "member" };

export default function Team() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data } = await api.get("/users");
    setUsers(data);
  }

  useEffect(() => {
    load();
  }, []);

  async function addUser(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.post("/users", form);
      setForm(empty);
      await load();
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to add user");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(u) {
    if (u.active) {
      await api.delete(`/users/${u.id}`);
    } else {
      await api.patch(`/users/${u.id}`, { active: true });
    }
    await load();
  }

  return (
    <div className="grid md:grid-cols-3 gap-6">
      {/* Add member */}
      <form
        onSubmit={addUser}
        className="bg-white rounded-xl shadow p-5 h-fit"
      >
        <h2 className="font-semibold text-gray-800 mb-3">Add team member</h2>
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
          className="w-full border rounded-md px-3 py-2 mb-3 text-sm"
        />
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
          className="w-full border rounded-md px-3 py-2 mb-3 text-sm"
        />
        <input
          type="password"
          placeholder="Temp password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
          className="w-full border rounded-md px-3 py-2 mb-3 text-sm"
        />
        <select
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
          className="w-full border rounded-md px-3 py-2 mb-4 text-sm"
        >
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>
        <button
          disabled={busy}
          className="w-full bg-indigo-600 text-white rounded-md py-2 text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
        >
          {busy ? "Adding…" : "Add member"}
        </button>
      </form>

      {/* List */}
      <div className="md:col-span-2 bg-white rounded-xl shadow overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-left">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t">
                <td className="px-4 py-3">{u.name}</td>
                <td className="px-4 py-3 text-gray-500">{u.email}</td>
                <td className="px-4 py-3">{u.role}</td>
                <td className="px-4 py-3">
                  <span
                    className={
                      u.active ? "text-green-600" : "text-gray-400"
                    }
                  >
                    {u.active ? "active" : "disabled"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleActive(u)}
                    className="text-xs text-gray-500 hover:text-indigo-600"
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
