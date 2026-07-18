import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useVertical } from "../vertical/VerticalContext";
import Logo, { LogoMark } from "./Logo";
import GlobalSearch from "./GlobalSearch";
import NotificationBell from "./NotificationBell";

const NAV = [
  {
    to: "/",
    end: true,
    label: "Dashboard",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3.75 13.5h6v6.75h-6zM3.75 3.75h6V10.5h-6zM13.5 3.75h6.75v6h-6.75zM13.5 12.75h6.75v7.5H13.5z"
      />
    ),
  },
  {
    to: "/my-day",
    label: "My Day",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    ),
  },
  {
    to: "/leads",
    label: "Leads",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
      />
    ),
  },
  {
    to: "/mbbs-guide",
    label: "MBBS Guide",
    vertical: "mbbs",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
      />
    ),
  },
  {
    to: "/india-playbook",
    label: "India Playbook",
    vertical: "mbbs",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z"
      />
    ),
  },
  {
    to: "/pipeline",
    label: "Pipeline",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 4.5v15m6-15v15m-10.875 0h15.75c.621 0 1.125-.504 1.125-1.125V5.625c0-.621-.504-1.125-1.125-1.125H4.125C3.504 4.5 3 5.004 3 5.625v12.75c0 .621.504 1.125 1.125 1.125z"
      />
    ),
  },
  {
    to: "/products",
    label: "Products",
    admin: true,
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9"
      />
    ),
  },
  {
    to: "/import",
    label: "Import",
    admin: true,
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
      />
    ),
  },
  {
    to: "/team",
    label: "Team",
    admin: true,
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z"
      />
    ),
  },
  {
    to: "/daily-report",
    label: "Daily Report",
    admin: true,
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z"
      />
    ),
  },
  {
    to: "/reports",
    label: "Reports",
    module: "reports",
    // Built and working, deliberately not surfaced in the UI yet.
    disabled: true,
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
      />
    ),
  },
  {
    to: "/invoices",
    label: "Invoices",
    module: "accounts",
    disabled: true,
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z"
      />
    ),
  },
  {
    to: "/resumes",
    label: "Resumes",
    module: "resumes",
    disabled: true,
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12h6m-6 3h6m-7.5 6h9a2.25 2.25 0 002.25-2.25V6.31a2.25 2.25 0 00-.659-1.591L14.63 1.66A2.25 2.25 0 0013.038 1H7.5A2.25 2.25 0 005.25 3.25v15.5A2.25 2.25 0 007.5 21z"
      />
    ),
  },
];

function Icon({ children }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.6}
      stroke="currentColor"
      className="w-5 h-5 shrink-0"
    >
      {children}
    </svg>
  );
}

function initials(name = "") {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function VerticalSwitcher({ compact }) {
  const { verticals, currentId, setCurrent } = useVertical();
  if (!verticals || verticals.length === 0) return null;

  // Single vertical → just show its name, no dropdown
  if (verticals.length === 1) {
    return (
      <div
        className={`flex items-center gap-2 ${
          compact ? "text-white text-sm" : "px-1 text-slate-300 text-sm"
        }`}
      >
        <span
          className="w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: verticals[0].color }}
        />
        {verticals[0].name}
      </div>
    );
  }

  return (
    <div className="relative">
      <select
        value={currentId ?? ""}
        onChange={(e) => setCurrent(Number(e.target.value))}
        className="w-full appearance-none bg-white/5 border border-white/10 text-white text-sm rounded-lg pl-8 pr-8 py-2 font-medium cursor-pointer hover:bg-white/10 focus:ring-2 focus:ring-indigo-500/40"
      >
        {verticals.map((v) => (
          <option key={v.id} value={v.id} className="text-slate-800">
            {v.name}
          </option>
        ))}
      </select>
      <span
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full"
        style={{
          backgroundColor:
            verticals.find((v) => v.id === currentId)?.color || "#6366f1",
        }}
      />
      <svg
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={2}
        stroke="currentColor"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
      </svg>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { current } = useVertical();
  const isAdmin = user?.role === "admin";
  const moduleSlugs = new Set((user?.modules || []).map((m) => m.slug));
  const items = NAV.filter((n) => {
    if (n.disabled) return false;
    if (n.admin && !isAdmin) return false;
    if (n.module && !isAdmin && !moduleSlugs.has(n.module)) return false;
    if (n.vertical && current?.slug !== n.vertical) return false;
    return true;
  });

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition ${
      isActive
        ? "bg-gradient-to-r from-[#E9C767] to-[#C9A227] text-slate-900 font-semibold shadow-md shadow-black/30"
        : "text-slate-400 hover:text-white hover:bg-white/5"
    }`;

  return (
    <div className="min-h-screen flex bg-slate-100">
      {/* Sidebar (desktop) */}
      <aside className="no-print hidden md:flex md:flex-col w-60 shrink-0 bg-slate-900 text-slate-300 sticky top-0 h-screen min-h-0">
        <div className="px-5 py-4 border-b border-white/5 shrink-0">
          <Logo size={34} subtitle="Lead workspace" />
        </div>

        <div className="px-3 pt-3 shrink-0">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1.5 px-1">
            Vertical
          </div>
          <VerticalSwitcher />
        </div>

        <div className="px-3 pt-2.5 flex items-center gap-2 shrink-0">
          <div className="flex-1 min-w-0">
            <GlobalSearch compact />
          </div>
          <NotificationBell compact panelAlign="left" />
        </div>

        {/* min-h-0 + overflow lets the nav scroll on short screens instead of
            clipping items / crushing the user footer */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-0.5 [scrollbar-width:thin] [scrollbar-color:#334155_transparent]">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={linkClass}>
              <Icon>{n.icon}</Icon>
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-3 border-t border-white/5 shrink-0">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-xs font-semibold text-white">
              {initials(user?.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm text-white truncate">{user?.name}</div>
              <div className="text-[11px] text-slate-500 capitalize">
                {user?.role}
              </div>
            </div>
            <button
              onClick={logout}
              title="Logout"
              className="text-slate-500 hover:text-red-400"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.6}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9"
                />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar + content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print md:hidden bg-slate-900 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-20">
          <Logo size={28} textClassName="text-white text-sm" />
          <div className="flex items-center gap-2">
            <VerticalSwitcher compact />
            <NotificationBell compact />
            <button
              onClick={logout}
              className="text-xs text-slate-400 hover:text-red-400"
            >
              Logout
            </button>
          </div>
        </header>
        <div className="no-print md:hidden bg-slate-900 px-3 pb-2">
          <GlobalSearch compact />
        </div>
        <nav className="no-print md:hidden bg-slate-900 px-2 pb-2 flex gap-1 overflow-x-auto">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  isActive
                    ? "bg-gradient-to-r from-[#E9C767] to-[#C9A227] text-slate-900 font-semibold"
                    : "text-slate-400 hover:bg-white/5"
                }`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 px-4 md:px-8 py-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
