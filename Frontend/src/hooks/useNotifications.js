import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "../context/AuthContext";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const POLL_MS = 60 * 1000;

// Loads the person's alerts, refreshes them every minute, and lets them mark alerts read.
export const useNotifications = () => {
  const { token } = useContext(AuthContext) || {};
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [failed, setFailed] = useState(false);
  const tokenRef = useRef(token);
  // Numbers each refresh. If the person marks something read while a refresh is still in
  // flight, that older answer is out of date and must not overwrite what they just did.
  const seq = useRef(0);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const request = useCallback(async (method, path = "") => {
    const res = await fetch(`${BASE_URL}/api/notifications${path}`, {
      method,
      headers: { Authorization: `Bearer ${tokenRef.current}` },
    });
    if (!res.ok) throw new Error("request failed");
    return res.json();
  }, []);

  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const res = await request("GET");
      if (mine !== seq.current) return; // outdated answer
      setItems(res.data);
      setUnread(res.unread);
      setFailed(false);
    } catch {
      if (mine === seq.current) setFailed(true); // keep showing what we had; the bell must never break a page
    }
  }, [request]);

  useEffect(() => {
    if (!token) return undefined;
    // The state updates happen after the request returns, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [token, refresh]);

  const markRead = useCallback(
    async (id) => {
      seq.current += 1; // discard any refresh still on its way
      // Update the screen first so it feels instant, then tell the server.
      setItems((prev) => prev.map((n) => (n._id === id && !n.readAt ? { ...n, readAt: new Date().toISOString() } : n)));
      setUnread((u) => Math.max(0, u - 1));
      try {
        await request("PATCH", `/${id}/read`);
      } catch {
        refresh(); // could not save: show the real state again
      }
    },
    [request, refresh]
  );

  const markAllRead = useCallback(async () => {
    seq.current += 1;
    setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() })));
    setUnread(0);
    try {
      await request("POST", "/read-all");
    } catch {
      refresh();
    }
  }, [request, refresh]);

  return { enabled: Boolean(token), items, unread, failed, refresh, markRead, markAllRead };
};
