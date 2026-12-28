import { filterModes } from "./appUtils";

export const slug = (user) =>
  String(user.slug || user.name || user.id)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase() || String(user.id);
export const profilePath = (user) => `/user/${encodeURIComponent(slug(user))}`;
export const parseModeParam = (value) => (filterModes.includes(value) ? value : "land");
export const parseRangeParam = (value) =>
  /^(?:all|month|3m|6m|[1-9]\d{3})$/.test(value) ? value : "month";

export function readRoute() {
  const params = new URLSearchParams(window.location.search);
  const requested = window.location.pathname.replace(/\/$/, "") || "/";
  const path = /^\/user\/[^/]+$/.test(requested) || ["/events", "/activites", "/classement"].includes(requested)
    ? requested : "/";
  return {
    path,
    mode: parseModeParam(params.get("mode")),
    range: parseRangeParam(params.get("range") ?? "all"),
  };
}

export function urlFor({ path, mode, range }) {
  const params = new URLSearchParams();
  if (mode !== "land") params.set("mode", mode);
  if (range !== "all") params.set("range", range);
  const search = params.toString();
  return path + (search ? "?" + search : "");
}
