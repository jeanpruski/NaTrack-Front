import { useEffect, useState } from "react";
import { apiGet } from "../utils/api";

export function useImportReviews(user, token, revision) {
  const active = user?.tracker_active && token;
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    if (!active) {
      setSnapshot(null);
      return;
    }
    const controller = new AbortController();
    let timer;
    const load = async () => {
      try {
        const items = await apiGet("/me/import-reviews", active, controller.signal);
        if (!Array.isArray(items)) throw new Error();
        if (!controller.signal.aborted) setSnapshot({ active, revision, items });
      } catch {
        if (!controller.signal.aborted) setSnapshot({ active, revision, failed: true });
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, 60000);
      }
    };
    load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [active, revision]);
  const data = active && snapshot?.active === active ? snapshot : null;
  return { items: data?.items || [], loading: !!active && data?.revision !== revision, failed: data?.failed };
}
