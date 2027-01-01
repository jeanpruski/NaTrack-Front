import { useEffect, useRef, useState } from "react";

const mobile = "(max-width: 780px)";
const interactive = "input, select, textarea, [contenteditable], .geo-map, .year-scroll, .report-plot, .heart-chart, .profile-tabs, .sports";

export function useMobileNavigation(main, { enabled, refreshing, refresh, tabs, active, select }) {
  const [pull, setPull] = useState(0);
  const [requested, setRequested] = useState(false);
  const actions = useRef();
  useEffect(() => {
    actions.current = { refresh, select };
  });
  useEffect(() => {
    if (!refreshing) setRequested(false);
  }, [refreshing]);
  useEffect(() => {
    const node = main.current;
    if (!node || !enabled) return;
    let start;
    const cancel = () => {
      start = null;
      setPull(0);
    };
    function begin(event) {
      cancel();
      if (event.touches.length !== 1 || !window.matchMedia(mobile).matches ||
          event.target.closest(interactive)) return;
      const { clientX: x, clientY: y } = event.touches[0];
      // Garder les gestes natifs de retour et d’avance sur les bords.
      if (x < 28 || x > window.innerWidth - 28) return;
      start = { x, y, top: window.scrollY <= 0, distance: 0 };
    }
    function move(event) {
      if (!start) return;
      if (event.touches.length !== 1) return cancel();
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (!start.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 6) {
        if (tabs && Math.abs(dx) > Math.abs(dy) * 1.6) start.axis = "x";
        else if (start.top && !refreshing && dy > Math.abs(dx) * 1.6) start.axis = "y";
        else return cancel();
      }
      if (!start.axis) return;
      if (event.cancelable) event.preventDefault();
      if (start.axis === "y") {
        start.distance = Math.max(0, dy);
        setPull(Math.min(1, start.distance / 90));
      }
    }
    function finish(event) {
      if (!start) return;
      const { x, y, axis, distance } = start;
      cancel();
      if (axis === "y" && distance >= 90) {
        setRequested(true);
        actions.current.refresh();
      } else if (axis === "x") {
        const dx = event.changedTouches[0].clientX - x;
        const dy = event.changedTouches[0].clientY - y;
        const next = active + (dx < 0 ? 1 : -1);
        if (Math.abs(dx) >= 70 && Math.abs(dx) > Math.abs(dy) * 1.6 && next >= 0 && next < tabs)
          actions.current.select(next);
      }
    }
    node.addEventListener("touchstart", begin, { passive: true });
    node.addEventListener("touchmove", move, { passive: false });
    node.addEventListener("touchend", finish);
    node.addEventListener("touchcancel", cancel);
    return () => {
      node.removeEventListener("touchstart", begin);
      node.removeEventListener("touchmove", move);
      node.removeEventListener("touchend", finish);
      node.removeEventListener("touchcancel", cancel);
    };
  }, [main, enabled, refreshing, tabs, active]);
  return { pull, updating: requested && refreshing };
}

// Comparer uniquement les séances du propriétaire déjà reçues par NaTrack.
export function useSyncNotice(userId, sessions, notify) {
  const previous = useRef(null);
  useEffect(() => {
    if (!userId || previous.current?.userId !== userId) previous.current = null;
    if (!userId || !sessions) return;
    const ids = new Set(sessions.filter(row => row.synced).map(row => row.id));
    if (previous.current && window.matchMedia?.(mobile).matches) {
      const added = [...ids].filter(id => !previous.current.ids.has(id)).length;
      if (added) notify(current => current || (added === 1 ? "Nouvelle séance Strava synchronisée" :
        added + " nouvelles séances Strava synchronisées"));
    }
    previous.current = { userId, ids };
  }, [userId, sessions, notify]);
}
