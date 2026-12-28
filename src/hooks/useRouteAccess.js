import { useEffect, useRef, useState } from "react";
import { apiGet, apiJson } from "../utils/api";

export function useRouteAccess(user, token, revision) {
  const activeToken = user?.tracker_active && token;
  const [snapshot, setSnapshot] = useState(null);
  const [update, setUpdate] = useState(0);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!activeToken) {
      setSnapshot(null);
      return;
    }
    const ctrl = new AbortController();
    let timer;
    const load = async () => {
      try {
        const data = await apiGet("/me/route-access", activeToken, ctrl.signal);
        if (!ctrl.signal.aborted) setSnapshot({ ...data, token: activeToken, revision });
      } catch {
        if (!ctrl.signal.aborted) setSnapshot({ token: activeToken, failed: true });
      } finally {
        if (!ctrl.signal.aborted) timer = setTimeout(load, 60000);
      }
    };
    load();
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [activeToken, revision, update]);
  const data = activeToken && snapshot?.token === activeToken ? snapshot : null;
  const links = data?.links || [];
  const incoming = links.filter((item) => item.owner_id === String(user?.id));
  const outgoing = links.filter((item) => item.viewer_id === String(user?.id));
  const find = (id) => outgoing.find((item) => item.owner_id === String(id));
  const allowed = (id) => {
    const item = find(id);
    return !!(Number(item?.accepted) && Number(item?.enabled));
  };
  const act = async (action, id) => {
    if (!activeToken || pending.current) return;
    setError("");
    pending.current = true;
    setBusy(true);
    try {
      const key = encodeURIComponent(id);
      const path = action === "request" ? "/users/" + key + "/route-request" : "/me/route-access/" + key;
      await apiJson("POST", path, { action }, activeToken);
    } catch {
      setError("Impossible de modifier ce partage. Vérifie son état et réessaie.");
    } finally {
      pending.current = false;
      setBusy(false);
      setUpdate((value) => value + 1);
    }
  };
  return {
    revision: data?.revision,
    incoming,
    outgoing,
    allowed,
    find,
    busy,
    act,
    error,
    failed: data?.failed,
    available: (id) => !!data?.available?.includes(String(id)),
    count: incoming.filter((item) => !Number(item.accepted) && Number(item.enabled)).length,
    retry: () => setUpdate((n) => n + 1),
  };
}
