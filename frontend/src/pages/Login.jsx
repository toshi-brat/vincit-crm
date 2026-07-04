import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import Logo from "../components/Logo";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err?.response?.data?.detail || "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-950">
      {/* Brand panel */}
      <div className="hidden lg:flex flex-col justify-between flex-1 p-12 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 relative overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#C9A227]/15 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 w-[28rem] h-[28rem] rounded-full bg-[#E9C767]/10 blur-3xl" />

        <div className="relative">
          <Logo size={40} textClassName="text-white text-lg" />
        </div>

        <div className="relative">
          <h2 className="text-4xl font-bold text-white leading-tight max-w-md">
            Guiding paths.{" "}
            <span className="bg-gradient-to-r from-[#E9C767] to-[#C9A227] bg-clip-text text-transparent">
              Building futures.
            </span>
          </h2>
          <p className="text-slate-400 mt-4 max-w-sm text-sm leading-relaxed">
            MBBS admissions and career visas — every lead, every follow-up, one
            workspace with a full activity trail.
          </p>
        </div>

        <div className="text-xs text-slate-600 relative">
          © {new Date().getFullYear()} Vincit Pathfinders LLP
        </div>
      </div>

      {/* Form panel */}
      <div className="flex-1 flex items-center justify-center bg-slate-100 px-4">
        <form onSubmit={onSubmit} className="w-full max-w-sm">
          <div className="lg:hidden flex justify-center mb-8">
            <Logo size={36} textClassName="text-slate-800 text-lg" />
          </div>

          <div className="bg-white rounded-2xl shadow-xl shadow-slate-200 border border-slate-200/60 p-8">
            <h1 className="text-xl font-bold text-slate-800 mb-1">
              Welcome back
            </h1>
            <p className="text-sm text-slate-400 mb-6">
              Sign in to your workspace.
            </p>

            {error && (
              <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg p-2.5">
                {error}
              </div>
            )}

            <label className="block text-sm font-medium text-slate-600 mb-1.5">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@company.com"
              className="w-full border rounded-lg px-3 py-2.5 mb-4 text-sm"
            />

            <label className="block text-sm font-medium text-slate-600 mb-1.5">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              className="w-full border rounded-lg px-3 py-2.5 mb-6 text-sm"
            />

            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
