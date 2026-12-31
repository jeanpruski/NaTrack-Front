import dayjs from "dayjs";
import "dayjs/locale/fr";
import { capFirst } from "./strings";

dayjs.locale("fr");

export const sports = {
  run: { label: "Course", color: "#11b981" },
  walk: { label: "Marche", color: "#a7d832" },
  swim: { label: "Natation", color: "#38baf1" },
  bike: { label: "Vélo", color: "#ff963d" },
  strength: { label: "Renforcement", color: "#a68af6" },
};
export const types = Object.keys(sports);
export const landTypes = ["run", "walk"];
export const filterModes = ["all", "land", ...types];
export const matchesSport = (type, mode) =>
  mode === "land" ? landTypes.includes(type) : mode === "all" ? types.includes(type) : type === mode;

// Pour le propriétaire, remplacer le résumé public ou partagé par le détail de la même séance.
export function personalFeed(shared, personal, viewerId) {
  const byId = new Map(shared.map((row) => [row.id, row]));
  for (const row of personal) {
    if (row.user_id !== String(viewerId) || !row.strava_activity_id) continue;
    const position = byId.get(row.id)?.recent_order;
    byId.set(row.id, position == null ? row : { ...row, recent_order: position });
  }
  return [...byId.values()].sort(byRecent);
}
export const distanceTypes = types.filter((type) => type !== "strength");

export function normType(value) {
  const name = String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[-_\s'’]+/g, "");
  if (
    [
      "run",
      "running",
      "course",
      "courseapied",
      "footing",
      "jogging",
      "trail",
      "trailrun",
      "virtualrun",
      "coursevirtuelle",
    ].includes(name)
  )
    return "run";
  if (["walk", "walking", "marche", "randonnee", "randonneepedestre", "hike", "hiking"].includes(name))
    return "walk";
  if (["bike", "ride", "cycling", "velo", "cyclisme", "veloderoute", "vtt", "gravel",
    "velogravel", "gravelride", "mountainbikeride", "velotoutterrain"].includes(name)) return "bike";
  if (["swim", "swimming", "natation", "nage"].includes(name)) return "swim";
  if (
    [
      "strength",
      "strengthtraining",
      "weighttraining",
      "workout",
      "pilates",
      "entrainement",
      "weightlifting",
      "musculation",
      "renfo",
      "renforcement",
      "renforcementmusculaire",
      "entrainementdemusculation",
      "entrainementmusculaire",
      "entrainementdeforce",
    ].includes(name)
  )
    return "strength";
  return null;
}

export function secondsFromSpeed(meters, kmh) {
  if (!(meters > 0 && kmh > 0)) return null;
  const seconds = Math.round((meters * 3.6) / kmh);
  return seconds > 0 && seconds <= 4294967295 ? seconds : null;
}

export function canChangeSession(user, session) {
  if (!user?.id || !session?.user_id || session.from_archive) return false;
  return String(user.id) === String(session.user_id) ||
    (user.role === "admin" && !!user.tracker_active && user.can_manage_sessions === true);
}

export const normalizeSession = (s) => {
  const type = normType(s.type);
  return {
    ...s,
    type,
    date: String(s.date).slice(0, 10),
    distance: type === "strength" ? 0 : Number(s.distance),
    duration_s:
      Number(s.duration_s) || (type !== "strength" && secondsFromSpeed(s.distance, s.speed_kmh)) || null,
    user_id: String(s.user_id),
    synced: !!Number(s.synced) || !!s.strava_activity_id,
    likes_count: Number(s.likes_count) || 0,
  };
};

export const number = (value, digits = 2) => value.toLocaleString("fr-FR", { maximumFractionDigits: digits });
const kilometers = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const km = (meters) => kilometers.format(meters / 1000);
export const distanceLabel = (distance) => (distance < 1000 ? `${number(distance)} m` : `${km(distance)} km`);
export const plural = (value, label) => `${number(value)} ${label}${value > 1 ? "s" : ""}`;
export const speed = (meters, seconds) =>
  meters && seconds ? `${number((meters * 3.6) / seconds, 1)} km/h` : "—";

export function duration(seconds, compact = false) {
  if (!seconds) return "—";
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor(seconds / 60) % 60;
  const secs = seconds % 60;
  if (compact && hours) return `${hours} h ${String(mins).padStart(2, "0")}`;
  if (compact && mins) return `${mins} min`;
  return [hours && `${hours} h`, mins && `${mins} min`, secs && `${secs} s`].filter(Boolean).join(" ");
}

export function statsFor(rows) {
  const result = {
    total: 0,
    seconds: 0,
    timedMeters: 0,
    distanceSeconds: 0,
    distanceCount: 0,
    strength: 0,
    longestStrength: 0,
    secondsByType: Object.fromEntries(types.map((type) => [type, 0])),
    timedCount: 0,
    longest: 0,
    days: new Set(),
    athletes: new Set(),
    run: 0,
    walk: 0,
    swim: 0,
    bike: 0,
  };
  for (const s of rows) {
    result.days.add(s.date);
    result.athletes.add(s.user_id);
    const seconds = s.duration_s || 0;
    if (seconds > 0) {
      result.seconds += seconds;
      result.secondsByType[s.type] += seconds;
      result.timedCount++;
    }
    if (s.type === "strength") {
      result.strength += seconds;
      result.longestStrength = Math.max(result.longestStrength, seconds);
      continue;
    }
    result.distanceCount++;
    result.total += s.distance;
    result[s.type] += s.distance;
    result.longest = Math.max(result.longest, s.distance);
    if (seconds > 0) {
      result.timedMeters += s.distance;
      result.distanceSeconds += seconds;
    }
  }
  return result;
}

export const dateKey = (date) => dayjs(date).format("YYYY-MM-DD");
export function activityYears(rows) {
  const years = rows.map((row) => row.date.slice(0, 4)).filter((year) => /^[1-9]\d{3}$/.test(year));
  return [...new Set(years)].sort().reverse();
}

export const currentYear = () => String(new Date().getFullYear());

export function filterYears(shared, personal) {
  // En début d’année, ne pas basculer sur l’historique avant la première séance.
  return [...new Set([currentYear(), ...activityYears(shared), ...activityYears(personal)])].sort().reverse();
}

export function getPeriod(range, now = dayjs()) {
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(range)) return getPeriod("month",dayjs(range+"-01"));
  let start = now.startOf("month");
  let end = now.endOf("month");
  let label = capFirst(now.format("MMMM YYYY"));
  if (range === "all") return { label: "Tout l’historique", from: "", to: "" };
  if (["3m", "6m"].includes(range)) {
    start = now.subtract(+range[0], "month");
    end = now;
    label = `${range[0]} derniers mois`;
  } else if (/^\d{4}$/.test(range)) {
    start = dayjs(range + "-01-01");
    end = start.endOf("year");
    label = range;
  }
  return { label, from: dateKey(start), to: dateKey(end) };
}

// Dans une journée, le rang 1 fourni par l’API correspond à la dernière
// séance terminée (ou saisie à la main). Les imports sans horaire restent à la fin.
export function byDaySequence(a, b) {
  const order = (b.recent_order ?? 0) - (a.recent_order ?? 0);
  if (order) return order;
  const start = a.start_datetime || a.created_at || "";
  const other = b.start_datetime || b.created_at || "";
  return Number(!start) - Number(!other) || start.localeCompare(other);
}

export function byRecent(a, b) {
  return (
    b.date.localeCompare(a.date) ||
    (a.recent_order ?? Infinity) - (b.recent_order ?? Infinity) ||
    String(b.start_datetime || b.created_at || "").localeCompare(
      String(a.start_datetime || a.created_at || "")
    ) ||
    String(b.id).localeCompare(String(a.id))
  );
}

export function recordsFor(rows, byTime = rows.length > 0 && rows.every((r) => r.type === "strength")) {
  const best = {};
  const weeks = new Map();
  const days = new Set();
  for (const row of rows) {
    const metric = row.type === "strength" ? "duration_s" : "distance";
    if (!best[row.type] || row[metric] > best[row.type][metric]) best[row.type] = row;
    days.add(row.date);
    if (!byTime && row.type === "strength") continue;
    const week = dateKey(dayjs(row.date).startOf("week"));
    weeks.set(week, (weeks.get(week) || 0) + (byTime ? row.duration_s : row.distance));
  }
  let bestWeek = null;
  const measure = byTime ? "duration_s" : "distance";
  for (const [date, value] of weeks) {
    if (!bestWeek || value > bestWeek[measure]) bestWeek = { date, [measure]: value };
  }
  let streak = 0,
    longestStreak = 0,
    previous;
  for (const date of [...days].sort()) {
    streak = previous && dayjs(date).diff(previous, "day") === 1 ? streak + 1 : 1;
    longestStreak = Math.max(longestStreak, streak);
    previous = date;
  }
  return { best, bestWeek, longestStreak };
}
