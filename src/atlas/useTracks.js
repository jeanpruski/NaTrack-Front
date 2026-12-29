import { useEffect, useMemo, useState } from "react";
import { apiGet } from "../utils/api";
import { routePoints } from "../utils/routePoints";
import { track } from "./geometry";

const empty = new Map();

// Les résumés publics ne contiennent jamais de référence externe. Les GPX saisis
// à la main conservent le contrôle d'accès de la route de partage existante.
export function useTracks(rows, token, owner, revision, sharedProfile = null, history = rows) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({});
  const plan = useMemo(() => {
    if (!token) return "";
    const years = new Set(),
      shared = [];
    for (const row of history) {
      if (row.type === "strength") continue;
      if (
        (owner && row.strava_activity_id) ||
        (sharedProfile && row.user_id === sharedProfile && row.synced && !row.from_archive)
      ) {
        years.add(row.date.slice(0, 4));
      } else if (Number(row.has_route)) shared.push(row.id);
    }
    return years.size || shared.length ? JSON.stringify({ years: [...years], shared, sharedProfile }) : "";
  }, [history, token, owner, sharedProfile]);
  useEffect(() => {
    if (!plan) {
      setState({});
      return;
    }
    const ctrl = new AbortController();
    const { years, shared, sharedProfile: memberId } = JSON.parse(plan);
    const base = memberId ? "/users/" + encodeURIComponent(memberId) : "/me";
    const results = new Map();
    const save = (id, points, elevation_m) => {
      if (points?.length > 1)
        results.set(String(id), { points, elevation_m, shape: track(points).sample(32) });
    };
    async function load() {
      let error = "";
      const tasks = [
        ...years.map((year) => async () => {
          const data = await apiGet(base + "/route-previews?year=" + year, token, ctrl.signal);
          for (const item of data) save(item.id, routePoints(item.polyline), item.elevation_m);
        }),
        ...shared.map((id) => async () => {
          const data = await apiGet(
            "/sessions/" + encodeURIComponent(id) + "/team-route",
            token,
            ctrl.signal,
          );
          save(id, data.points);
        }),
      ];
      for (const task of tasks) {
        if (ctrl.signal.aborted) return;
        try {
          await task();
        } catch (e) {
          error = e.message;
        }
      }
      if (!ctrl.signal.aborted) setState({ token, plan, attempt, revision, results, error });
    }
    load();
    return () => ctrl.abort();
  }, [token, plan, attempt, revision]);
  const active = !!plan && state.token === token && state.plan === plan;
  const results = active ? state.results : empty;
  const allRoutes = useMemo(
    () =>
      history.filter((r) => results.has(String(r.id))).map((r) => ({ ...r, ...results.get(String(r.id)) })),
    [results, history],
  );
  const routes = useMemo(() => {
    if (history === rows) return allRoutes;
    const visible = new Set(rows.map((r) => r.id));
    return allRoutes.filter((r) => visible.has(r.id));
  }, [rows, history, allRoutes]);
  return {
    routes,
    allRoutes,
    results,
    loading: !!plan && (!active || state.attempt !== attempt || state.revision !== revision),
    error: active && state.error,
    retry: () => setAttempt((a) => a + 1),
  };
}
