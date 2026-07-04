import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useVertical } from "../vertical/VerticalContext";

function Stat({ label, value, accent, chip }) {
  return (
    <div className="card p-5 relative overflow-hidden">
      <div className="flex items-start justify-between">
        <div className="text-sm text-slate-500">{label}</div>
        {chip && (
          <span
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: `${chip}1a`, color: chip }}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: chip }} />
          </span>
        )}
      </div>
      <div className={`text-3xl font-bold mt-2 ${accent || "text-slate-800"}`}>
        {value}
      </div>
    </div>
  );
}

function BarList({ title, items, getLabel, getValue, getColor }) {
  const max = Math.max(1, ...items.map(getValue));
  return (
    <div className="card p-5">
      <h2 className="font-semibold text-slate-800 mb-4">{title}</h2>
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
  const { currentId, current } = useVertical();
  const isAdmin = user?.role === "admin";
  const [s, setS] = useState(null);

  useEffect(() => {
    if (!currentId) return;
    setS(null);
    api.get("/stats/summary").then((r) => setS(r.data));
  }, [currentId]);

  if (!s) return <div className="text-gray-400">Loading…</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-800">
          Welcome, {user?.name}
        </h1>
        <p className="text-gray-500 text-sm">
          {current ? `${current.name} · ` : ""}
          {isAdmin ? "team-wide overview" : "your leads overview"}
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Total leads" value={s.total_leads} chip="#6366f1" />
        <Stat label="Won" value={s.won} accent="text-green-600" chip="#22c55e" />
        <Stat label="Lost" value={s.lost} accent="text-red-600" chip="#ef4444" />
        <Stat
          label="Win rate"
          chip="#0ea5e9"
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
        <BarList
          title="Interest by product"
          items={s.by_product || []}
          getLabel={(x) => x.name}
          getValue={(x) => x.count}
          getColor={() => "#C9A227"}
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
