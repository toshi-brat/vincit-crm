import { useAuth } from "../auth/AuthContext";

export default function Dashboard() {
  const { user } = useAuth();
  return (
    <div>
      <h1 className="text-xl font-bold text-gray-800">
        Welcome, {user?.name}
      </h1>
      <p className="text-gray-500 mt-1">
        Dashboard charts land in Phase 8. Leads, pipeline, and import come first.
      </p>
    </div>
  );
}
