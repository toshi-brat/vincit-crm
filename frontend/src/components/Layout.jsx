import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const linkBase = "px-3 py-2 rounded-md text-sm font-medium";

function navClass({ isActive }) {
  return `${linkBase} ${
    isActive ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-100"
  }`;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === "admin";

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link to="/" className="font-bold text-indigo-700">
              CRM
            </Link>
            <nav className="flex items-center gap-1 ml-4">
              <NavLink to="/" end className={navClass}>
                Dashboard
              </NavLink>
              <NavLink to="/leads" className={navClass}>
                Leads
              </NavLink>
              <NavLink to="/pipeline" className={navClass}>
                Pipeline
              </NavLink>
              {isAdmin && (
                <>
                  <NavLink to="/import" className={navClass}>
                    Import
                  </NavLink>
                  <NavLink to="/team" className={navClass}>
                    Team
                  </NavLink>
                </>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-gray-500">
              {user?.name}{" "}
              <span className="text-xs text-gray-400">({user?.role})</span>
            </span>
            <button
              onClick={logout}
              className="text-gray-600 hover:text-red-600"
            >
              Logout
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
