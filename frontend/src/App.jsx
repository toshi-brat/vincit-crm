import { useEffect, useState } from "react";
import api from "./api/client";

export default function App() {
  const [status, setStatus] = useState("checking...");

  useEffect(() => {
    api
      .get("/health")
      .then((r) => setStatus(r.data.status))
      .catch(() => setStatus("API unreachable"));
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="bg-white shadow rounded-xl p-8 text-center">
        <h1 className="text-2xl font-bold text-gray-800">CRM</h1>
        <p className="mt-2 text-gray-500">Phase 1 scaffold running.</p>
        <p className="mt-4 text-sm">
          API status:{" "}
          <span
            className={
              status === "healthy" ? "text-green-600" : "text-red-600"
            }
          >
            {status}
          </span>
        </p>
      </div>
    </div>
  );
}
