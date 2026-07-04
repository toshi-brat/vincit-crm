import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";

const VerticalContext = createContext(null);

export function VerticalProvider({ children }) {
  const { user } = useAuth();
  const [verticals, setVerticals] = useState([]);
  const [currentId, setCurrentId] = useState(() => {
    const v = localStorage.getItem("vertical_id");
    return v ? Number(v) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    api
      .get("/verticals")
      .then((r) => {
        setVerticals(r.data);
        setCurrentId((prev) => {
          const valid = r.data.find((v) => v.id === prev);
          const next = valid ? prev : r.data[0]?.id ?? null;
          if (next) localStorage.setItem("vertical_id", String(next));
          return next;
        });
      })
      .finally(() => setLoading(false));
  }, [user]);

  function setCurrent(id) {
    localStorage.setItem("vertical_id", String(id));
    setCurrentId(id);
  }

  const current = verticals.find((v) => v.id === currentId) || null;

  return (
    <VerticalContext.Provider
      value={{ verticals, currentId, current, setCurrent, loading }}
    >
      {children}
    </VerticalContext.Provider>
  );
}

export function useVertical() {
  return useContext(VerticalContext);
}
