import { useCallback, useContext } from "react";
import { AuthContext } from "../context/AuthContext";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const useExams = () => {
  const { token } = useContext(AuthContext);

  const request = useCallback(
    async (method, path = "", body = null) => {
      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${BASE_URL}/api/exams${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Something went wrong");
      return data;
    },
    [token]
  );

  const listExams = useCallback(
    (params = {}) => {
      const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));
      const query = new URLSearchParams(clean).toString();
      return request("GET", query ? `?${query}` : "");
    },
    [request]
  );

  const getExam = useCallback((slug) => request("GET", `/${slug}`), [request]);
  const getFollowed = useCallback(() => request("GET", "/my/followed"), [request]);
  const followExam = useCallback((id) => request("POST", `/${id}/follow`), [request]);
  const unfollowExam = useCallback((id) => request("DELETE", `/${id}/follow`), [request]);
  const updateStage = useCallback((id, stage) => request("PATCH", `/${id}/follow`, { stage }), [request]);

  return { listExams, getExam, getFollowed, followExam, unfollowExam, updateStage };
};
