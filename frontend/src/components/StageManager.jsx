import { useState } from "react";
import api from "../api/client";
import { useVertical } from "../vertical/VerticalContext";

export default function StageManager({ stages, onChange }) {
  const { currentId } = useVertical();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6366f1");
  const [error, setError] = useState("");

  async function addStage(e) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return;
    await api.post("/stages", {
      name: name.trim(),
      color,
      vertical_id: currentId,
    });
    setName("");
    await onChange();
  }

  async function rename(s, newName) {
    if (!newName || newName === s.name) return;
    await api.patch(`/stages/${s.id}`, { name: newName });
    await onChange();
  }

  async function recolor(s, newColor) {
    await api.patch(`/stages/${s.id}`, { color: newColor });
    await onChange();
  }

  async function remove(s) {
    let moveTo = null;
    try {
      await api.delete(`/stages/${s.id}`);
    } catch (err) {
      const detail = err?.response?.data?.detail || "";
      if (detail.includes("move_to")) {
        const other = stages.find((x) => x.id !== s.id);
        if (
          other &&
          confirm(
            `"${s.name}" has leads. Move them to "${other.name}" and delete?`
          )
        ) {
          moveTo = other.id;
          await api.delete(`/stages/${s.id}?move_to=${moveTo}`);
        } else {
          return;
        }
      } else {
        setError(detail || "Could not delete stage");
        return;
      }
    }
    await onChange();
  }

  return (
    <div className="bg-white rounded-xl shadow p-4 mb-4">
      <h2 className="font-semibold text-gray-800 mb-3">Manage stages</h2>
      {error && (
        <div className="mb-3 text-sm text-red-600 bg-red-50 rounded p-2">
          {error}
        </div>
      )}

      <div className="space-y-2 mb-4">
        {stages.map((s) => (
          <div key={s.id} className="flex items-center gap-2">
            <input
              type="color"
              value={s.color}
              onChange={(e) => recolor(s, e.target.value)}
              className="w-8 h-8 border rounded cursor-pointer"
              title="Stage color"
            />
            <input
              defaultValue={s.name}
              onBlur={(e) => rename(s, e.target.value.trim())}
              className="border rounded-md px-3 py-1.5 text-sm flex-1"
            />
            <button
              onClick={() => remove(s)}
              className="text-xs text-gray-400 hover:text-red-600 px-2"
            >
              Delete
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={addStage} className="flex items-center gap-2 border-t pt-3">
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="w-8 h-8 border rounded cursor-pointer"
        />
        <input
          placeholder="New stage name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="border rounded-md px-3 py-1.5 text-sm flex-1"
        />
        <button className="bg-indigo-600 text-white rounded-md px-3 py-1.5 text-sm font-medium hover:bg-indigo-700">
          Add
        </button>
      </form>
      <p className="text-xs text-gray-400 mt-2">
        Tip: edit a name and click away to save. Drag-reorder coming in polish.
      </p>
    </div>
  );
}
