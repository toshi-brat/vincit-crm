import { useCallback, useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useVertical } from "../vertical/VerticalContext";
import LeadDrawer from "../components/LeadDrawer";
import ContactIcons from "../components/ContactIcons";

function addDays(iso, n) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function LeadRow({ lead, today, onOpen, onPatch }) {
  const overdue = lead.follow_up_at && lead.follow_up_at < today;
  return (
    <div
      onClick={() => onOpen(lead.id)}
      className="group bg-white rounded-xl border border-slate-200/80 shadow-sm p-3 hover:shadow-md hover:border-slate-300 transition cursor-pointer"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-sm text-slate-800 group-hover:text-indigo-700 truncate">
            {lead.name}
          </div>
          {(lead.phone || lead.company) && (
            <div className="text-xs text-slate-500 truncate">
              {lead.phone}
              {lead.phone && lead.company ? " · " : ""}
              {lead.company}
            </div>
          )}
        </div>
        <ContactIcons phone={lead.phone} email={lead.email} message={`Hi ${lead.name}, `} />
        {lead.follow_up_at && (
          <span
            className={`text-[10px] font-medium rounded-full px-2 py-0.5 shrink-0 ${
              overdue
                ? "bg-red-100 text-red-600"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {lead.follow_up_at}
          </span>
        )}
      </div>

      {lead.next_action && (
        <div className="mt-1.5 text-xs text-slate-600 flex items-start gap-1.5">
          <span className="text-[#C9A227]">▸</span>
          <span className="line-clamp-2">{lead.next_action}</span>
        </div>
      )}

      {lead.product && (
        <span className="inline-block mt-1.5 text-[10px] bg-gradient-to-r from-[#E9C767]/25 to-[#C9A227]/25 text-[#8a6d14] border border-[#C9A227]/30 rounded-full px-2 py-0.5 font-medium">
          {lead.product.name}
        </span>
      )}

      {/* Quick actions */}
      <div
        className="flex items-center gap-1.5 mt-2 pt-2 border-t border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => onPatch(lead.id, { follow_up_at: addDays(today, 1) })}
          className="text-[11px] px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600"
        >
          Tomorrow
        </button>
        <button
          onClick={() => onPatch(lead.id, { follow_up_at: addDays(today, 3) })}
          className="text-[11px] px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600"
        >
          +3d
        </button>
        <label className="text-[11px] px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer">
          Date
          <input
            type="date"
            className="sr-only"
            onChange={(e) =>
              e.target.value &&
              onPatch(lead.id, { follow_up_at: e.target.value })
            }
          />
        </label>
        <button
          onClick={() => onPatch(lead.id, { follow_up_at: null })}
          title="Clear follow-up (done)"
          className="ml-auto text-[11px] px-2 py-1 rounded-md bg-green-50 hover:bg-green-100 text-green-700 font-medium"
        >
          ✓ Done
        </button>
      </div>
    </div>
  );
}

function Section({ title, tone, count, children, empty }) {
  const tones = {
    red: "text-red-600 bg-red-50 border-red-100",
    amber: "text-amber-700 bg-amber-50 border-amber-100",
    blue: "text-indigo-700 bg-indigo-50 border-indigo-100",
    purple: "text-purple-700 bg-purple-50 border-purple-100",
    slate: "text-slate-600 bg-slate-50 border-slate-200",
  };
  return (
    <div>
      <div
        className={`flex items-center justify-between rounded-lg border px-3 py-2 mb-3 ${tones[tone]}`}
      >
        <span className="font-semibold text-sm">{title}</span>
        <span className="text-xs font-bold rounded-full bg-white/70 px-2 py-0.5">
          {count}
        </span>
      </div>
      {count === 0 ? (
        <p className="text-xs text-slate-400 px-1 pb-2">{empty}</p>
      ) : (
        <div className="space-y-2">{children}</div>
      )}
    </div>
  );
}

export default function DayWork() {
  const { user } = useAuth();
  const { currentId, current } = useVertical();
  const [data, setData] = useState(null);
  const [openLeadId, setOpenLeadId] = useState(null);

  const load = useCallback(async () => {
    if (!currentId) return;
    const { data } = await api.get("/daywork");
    setData(data);
  }, [currentId]);

  useEffect(() => {
    load();
  }, [load]);

  async function patch(id, body) {
    // optimistic: drop from view, then reconcile
    await api.patch(`/leads/${id}`, body);
    await load();
  }

  if (!data) return <div className="text-slate-400">Loading…</div>;

  const total =
    data.counts.overdue +
    data.counts.today +
    data.counts.needs_action +
    data.counts.stale;

  return (
    <div className="max-w-5xl">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-slate-800">My Day</h1>
        <p className="text-sm text-slate-500">
          {current?.name} ·{" "}
          {new Date(data.date + "T00:00:00").toLocaleDateString(undefined, {
            weekday: "long",
            month: "short",
            day: "numeric",
          })}{" "}
          ·{" "}
          {total === 0
            ? "You're all caught up 🎉"
            : `${total} to act on`}
        </p>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6">
        <Section
          title="Overdue"
          tone="red"
          count={data.counts.overdue}
          empty="Nothing overdue."
        >
          {data.overdue.map((l) => (
            <LeadRow
              key={l.id}
              lead={l}
              today={data.date}
              onOpen={setOpenLeadId}
              onPatch={patch}
            />
          ))}
        </Section>

        <Section
          title="Today"
          tone="amber"
          count={data.counts.today}
          empty="No follow-ups scheduled for today."
        >
          {data.today.map((l) => (
            <LeadRow
              key={l.id}
              lead={l}
              today={data.date}
              onOpen={setOpenLeadId}
              onPatch={patch}
            />
          ))}
        </Section>

        <Section
          title="Needs action (new)"
          tone="blue"
          count={data.counts.needs_action}
          empty="No untouched new leads."
        >
          {data.needs_action.map((l) => (
            <LeadRow
              key={l.id}
              lead={l}
              today={data.date}
              onOpen={setOpenLeadId}
              onPatch={patch}
            />
          ))}
        </Section>

        <Section
          title="Stale (gone quiet)"
          tone="purple"
          count={data.counts.stale}
          empty="Nothing going stale."
        >
          {data.stale.map((l) => (
            <LeadRow
              key={l.id}
              lead={l}
              today={data.date}
              onOpen={setOpenLeadId}
              onPatch={patch}
            />
          ))}
        </Section>
      </div>

      {data.counts.upcoming > 0 && (
        <div className="mt-8">
          <Section
            title="Upcoming (next 7 days)"
            tone="slate"
            count={data.counts.upcoming}
            empty=""
          >
            <div className="grid md:grid-cols-3 gap-2">
              {data.upcoming.map((l) => (
                <LeadRow
                  key={l.id}
                  lead={l}
                  today={data.date}
                  onOpen={setOpenLeadId}
                  onPatch={patch}
                />
              ))}
            </div>
          </Section>
        </div>
      )}

      {openLeadId && (
        <LeadDrawer
          leadId={openLeadId}
          onClose={() => setOpenLeadId(null)}
          onUpdated={load}
        />
      )}
    </div>
  );
}
