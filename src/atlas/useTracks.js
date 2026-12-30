import { useEffect, useMemo, useRef, useState } from "react";
import { apiGet } from "../utils/api";
import { routePoints } from "../utils/routePoints";
import { track } from "./geometry";

const empty = new Map();
const usesPreview = (row, owner, sharedProfile) =>
  (owner && row.strava_activity_id) ||
  (sharedProfile && row.user_id === sharedProfile && row.synced && !row.from_archive);
const taskKey = (year, id) => id == null ? year : "route:" + id;

// Les résumés publics ne contiennent jamais de référence externe. Les GPX saisis
// à la main conservent le contrôle d'accès de la route de partage existante.
export function useTracks(history, token, owner, revision, sharedProfile = null, year = null) {
  // Un changement de période réordonne les tâches restantes sans relancer les requêtes.
  const preferredYear = useRef(year);
  useEffect(() => { preferredYear.current = year; }, [year]);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({});
  const plan = useMemo(() => {
    if (!token) return "";
    const years = new Set(),
      shared = [];
    for (const row of history) {
      if (row.type === "strength") continue;
      if (usesPreview(row, owner, sharedProfile)) {
        years.add(row.date.slice(0, 4));
      } else if (Number(row.has_route)) shared.push({ id: row.id, year: row.date.slice(0, 4) });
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
      const tasks = [...years.map(year => ({ year })), ...shared];
      while (tasks.length) {
        if (ctrl.signal.aborted) return;
        const priority = tasks.findIndex(task => task.year === preferredYear.current);
        const [{ id, year }] = tasks.splice(Math.max(0, priority), 1);
        try {
          if (id != null) {
            const data = await apiGet("/sessions/" + encodeURIComponent(id) + "/team-route", token, ctrl.signal);
            save(id, data.points);
          } else {
            const data = await apiGet(base + "/route-previews?year=" + year, token, ctrl.signal);
            for (const item of data) save(item.id, routePoints(item.polyline), item.elevation_m);
          }
        } catch (e) {
          error = e.message;
        }
        if (ctrl.signal.aborted) return;
        // Publier chaque lot sans muter la carte déjà rendue. Les analyses attendent le dernier.
        setState({ token, plan, attempt, revision, results: new Map(results), error, pending: new Set(tasks.map(task => taskKey(task.year, task.id))) });
      }
    }
    load();
    return () => ctrl.abort();
  }, [token, plan, attempt, revision]);
  const active = !!plan && state.token === token && state.plan === plan;
  const current = active && state.attempt === attempt && state.revision === revision;
  const loading = !!plan && (!current || state.pending.size > 0);
  // Une année déjà traitée peut ne contenir aucun GPS, même si d’autres années chargent.
  const loadingFor = rows => loading && rows.some(row => {
    if (row.type === "strength") return false;
    const preview = usesPreview(row, owner, sharedProfile);
    if (!preview && !Number(row.has_route)) return false;
    return !current || state.pending.has(taskKey(row.date.slice(0, 4), preview ? null : row.id));
  });
  const results = active ? state.results : empty;
  const allRoutes = useMemo(
    () =>
      history.filter((r) => results.has(String(r.id))).map((r) => ({ ...r, ...results.get(String(r.id)) })),
    [results, history],
  );
  return {
    allRoutes,
    results,
    loading,
    loadingFor,
    error: active && state.error,
    retry: () => setAttempt((a) => a + 1),
  };
}
