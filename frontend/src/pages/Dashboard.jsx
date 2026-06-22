import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";

function Stat({ label, value, accent }) {
  return (
    <div className="bg-white rounded-xl shadow p-5">
      <div className="text-sm text-gray-500">{label}</div>
      <div className={`text-3xl font-bold mt-1 ${accent || "text-gray-800"}`}>
        {value}
      </div>
    </div>
  );
}

function BarList({ title, items, getLabel, getValue, getColor }) {
  const max = Math.max(1, ...items.map(getValue));
  return (
    <div className="bg-white rounded-xl shadow p-5">
      <h2 className="font-semibold text-gray-800 mb-4">{title}</h2>
      {items.length === 0 ? (
        <p className="text-gray-400 text-sm">No data yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((it, i) => (
            <div key={i}>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">{getLabel(it)}</span>
                <span className="text-gray-400">{getValue(it)}</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(getValue(it) / max) * 100}%`,
                    backgroundColor: getColor ? getColor(it) : "#6366f1",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [s, setS] = useState(null);

  useEffect(() => {
    api.get("/stats/summary").then((r) => setS(r.data));
  }, []);

  if (!s) return <div className="text-gray-400">Loading…</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-800">
          Welcome, {user?.name}
        </h1>
        <p className="text-gray-500 text-sm">
          {isAdmin ? "Team-wide overview" : "Your leads overview"}
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Total leads" value={s.total_leads} />
        <Stat label="Won" value={s.won} accent="text-green-600" />
        <Stat label="Lost" value={s.lost} accent="text-red-600" />
        <Stat
          label="Win rate"
          value={
            s.won + s.lost > 0
              ? `${Math.round((s.won / (s.won + s.lost)) * 100)}%`
              : "—"
          }
        />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <BarList
          title="Leads by stage"
          items={s.by_stage}
          getLabel={(x) => x.name}
          getValue={(x) => x.count}
          getColor={(x) => x.color}
        />
        <BarList
          title="Leads by source"
          items={s.by_source}
          getLabel={(x) => x.source}
          getValue={(x) => x.count}
        />
        {isAdmin && (
          <BarList
            title="Leads by team member"
            items={s.by_member}
            getLabel={(x) => x.name}
            getValue={(x) => x.count}
          />
        )}
      </div>
    </div>
  );
}
