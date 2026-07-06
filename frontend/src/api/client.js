import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000",
});

// Endpoints that are scoped to the active vertical (business line).
const VERTICAL_SCOPED = ["/leads", "/stages", "/stats", "/products", "/daywork"];

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;

  // Auto-attach the active vertical to GET requests for scoped endpoints,
  // so list / pipeline / dashboard views always show one vertical at a time.
  const method = (config.method || "get").toLowerCase();
  const url = config.url || "";
  const scoped = VERTICAL_SCOPED.some(
    (p) => url === p || url.startsWith(`${p}?`) || url.startsWith(`${p}/`)
  );
  if (method === "get" && scoped) {
    const vid = localStorage.getItem("vertical_id");
    if (vid && !(config.params && config.params.vertical_id != null)) {
      config.params = { ...(config.params || {}), vertical_id: Number(vid) };
    }
  }
  return config;
});

export default api;
