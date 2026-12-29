import { currentYear, distanceTypes, filterModes, types } from "./appUtils";

export const slug = (user) =>
  String(user.slug || user.name || user.id)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase() || String(user.id);
export const profilePath = (user) => `/user/${encodeURIComponent(slug(user))}`;
export const parseModeParam = (value) => (filterModes.includes(value) ? value : null);

export const isExplorerView = (view) => ["carte", "chemins", "villes", "lieu"].includes(view);

// Calculer les choix avant le filtrage par sport, pour pouvoir passer d’un sport à l’autre.
export function profileModes(rows, { from, to }, supported = types) {
  const available = new Set();
  for (const row of rows) {
    if (!from || (row.date >= from && row.date <= to)) available.add(row.type);
  }
  const modes = supported.filter((type) => available.has(type));
  if (modes.length < 2) return modes;
  return available.has("run") && available.has("walk") ? ["all", "land", ...modes] : ["all", ...modes];
}

export const explorerModes = (routes, period) => profileModes(routes, period, distanceTypes);

// Les filtres explicites restent prioritaires, y compris sur un lien vers l’accueil.
export function routeForUser(route, user) {
  const mode = route.mode ?? (route.path === "/" ? "all" : parseModeParam(user?.preferred_sport) ?? "all");
  return { ...route, mode: isExplorerView(route.view) && mode === "strength" ? "all" : mode };
}

const defaultRange = (path) => path === "/" ? "month" : currentYear();

export const parseRangeParam = (value, path) =>
  /^(?:all|month|3m|6m|[1-9]\d{3}(?:-(?:0[1-9]|1[0-2]))?)$/.test(value) ? value : defaultRange(path);

export function readRoute() {
  const params = new URLSearchParams(window.location.search);
  const requested = window.location.pathname.replace(/\/$/, "") || "/";
  const path =
    /^\/user\/[^/]+$/.test(requested) || ["/events", "/activites", "/classement"].includes(requested)
      ? requested
      : "/";
  return {
    path,
    ...(path.startsWith("/user/") &&
    ["calendrier", "carte", "chemins", "villes", "lieu", "mensuel", "annuel"].includes(params.get("vue"))
      ? { view: params.get("vue") }
      : {}),
    mode: parseModeParam(params.get("mode")),
    range: parseRangeParam(params.get("range"), path),
  };
}

export function urlFor({ path, mode, range, view }) {
  const params = new URLSearchParams();
  if (mode != null) params.set("mode", mode);
  if (range !== defaultRange(path)) params.set("range", range);
  if (path.startsWith("/user/") && view) params.set("vue", view);
  const search = params.toString();
  return path + (search ? "?" + search : "");
}

// Les périodes glissantes et l’historique complet gardent leurs propres cumuls.
export function defaultRecap(range) {
  if (/^\d{4}$/.test(range)) return "annuel";
  if (range === "month" || /^\d{4}-\d{2}$/.test(range)) return "mensuel";
  return undefined;
}
