import { useCallback, useContext } from "react";
import { AuthContext } from "../context/AuthContext";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const useIngest = () => {
  const { token } = useContext(AuthContext);

  const request = useCallback(
    async (method, path, body = null) => {
      const res = await fetch(`${BASE_URL}/api/ingest${path}`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.message || "Something went wrong");
        err.status = res.status;
        throw err;
      }
      return data;
    },
    [token]
  );

  return {
    getSources: useCallback(() => request("GET", "/sources"), [request]),
    runFetch: useCallback((sourceId) => request("POST", "/run", sourceId ? { sourceId } : {}), [request]),
    getDrafts: useCallback((status = "pending") => request("GET", `/drafts?status=${status}`), [request]),
    enrichDraft: useCallback((id, refresh = false) => request("POST", `/drafts/${id}/enrich${refresh ? "?refresh=1" : ""}`), [request]),
    approveDraft: useCallback((id, body) => request("POST", `/drafts/${id}/approve`, body), [request]),
    restoreDrafts: useCallback(() => request("POST", "/drafts/restore"), [request]),
    dismissDrafts: useCallback((mode) => request("POST", "/drafts/dismiss", { mode }), [request]),
    rejectDraft: useCallback((id) => request("POST", `/drafts/${id}/reject`), [request]),
    getChanged: useCallback(() => request("GET", "/changed"), [request]),
    dismissChanged: useCallback((id, verified) => request("PATCH", `/changed/${id}`, { verified }), [request]),
  };
};
