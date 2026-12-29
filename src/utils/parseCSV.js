import dayjs from "dayjs";
import { normType, secondsFromSpeed } from "./appUtils";

export function parseCSV(text) {
  const input = String(text || "").replace(/^\uFEFF/, "");
  const header = input.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, "");
  const delimiter = [";", "\t", ","].sort((a, b) => header.split(b).length - header.split(a).length)[0];
  const rows = [];
  let row = [],
    field = "",
    quoted = false;
  for (let i = 0; i <= input.length; i++) {
    const ch = input[i] ?? "\n";
    if (ch === '"') {
      if (quoted && input[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === delimiter || ch === "\n")) {
      row.push(field.trim());
      field = "";
      if (ch === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else if (ch !== "\r") field += ch;
  }
  if (quoted) throw new Error("Une cellule du CSV n’est pas fermée.");
  return rows;
}

const clean = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const numeric = (input) =>
  Number(
    String(input || "")
      .replace(/\s/g, "")
      .replace(",", ".")
  );
const pad = (x) => String(x).padStart(2, "0");
const months = [
  "jan janvier january janv",
  "feb fev fevr fevrier february",
  "mar mars march",
  "apr avril april avr",
  "mai may",
  "jun juin june",
  "jul juillet july juil juill",
  "aug aout august",
  "sep sept septembre september",
  "oct octobre october",
  "nov novembre november",
  "dec decembre december",
];

// Read Strava's wall clock date without converting it through the browser's timezone.
export function readDate(input) {
  const raw = String(input || "").trim();
  const clock = raw.match(/(?:T|\s)(\d{1,2}):(\d\d)(?::(\d\d))?(?:\s*(AM|PM))?/i);
  const parts = clean(clock ? raw.slice(0, clock.index) : raw).split(" ");
  if (parts.length !== 3) return null;
  let [d, m, y] = parts;
  if (d.length === 4 && /^\d+$/.test(d)) [d, y] = [y, d];
  if (/^[a-z]/.test(d)) [d, m] = [m, d];
  if (!/^\d+$/.test(m)) m = months.findIndex((names) => names.split(" ").includes(m)) + 1;
  const date = `${y}-${pad(m)}-${pad(d)}`;
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(date) || dayjs(date).format("YYYY-MM-DD") !== date) return null;
  if (!clock) return { date };
  const [, h, min, sec = "00", suffix] = clock;
  const hour = suffix ? (+h % 12) + (suffix.toLowerCase() === "pm" ? 12 : 0) : +h;
  if (hour > 23 || +min > 59 || +sec > 59) return null;
  return { date, start_datetime: `${date} ${pad(hour)}:${min}:${sec}` };
}

export function secondsOf(raw) {
  if (!raw) return null;
  const parts = String(raw).trim().split(":");
  if (parts.length > 3 || parts.some((s, i) => !/^\d+(?:[.,]\d+)?$/.test(s) || (i && +s > 59))) return null;
  const seconds = Math.round(parts.reduce((sum, s) => sum * 60 + numeric(s), 0));
  return seconds > 0 && seconds <= 4294967295 ? seconds : null;
}

export function readActivities(text, distanceUnit) {
  const input = parseCSV(text);
  if (!input.length) throw new Error("Le fichier est vide.");
  const headers = input[0].map(clean);
  const index = (...names) => headers.findIndex((s) => names.includes(s));
  const activityId = index("activity id", "id de l activite", "identifiant de l activite", "id d activite");
  const isStrava = activityId >= 0;
  const id = isStrava ? activityId : index("strava activity id", "id strava");
  let date = index("date", "date de l activite", "activity date", "start date local");
  let type = index("type", "sport", "activity type", "type d activite", "type de l activite", "sport type");
  const preciseSport = index("sport type", "type de sport");
  const indoor = index("trainer", "indoor", "home trainer", "en interieur", "entrainement en salle");
  const meters = index("distance m", "metrage m", "distance metres", "distance meters", "metrage");
  const km = index("distance km");
  const distances = headers.flatMap((name, i) => (name === "distance" ? [i] : []));
  const moving = index(
    "moving time",
    "moving time s",
    "temps de deplacement",
    "duree de deplacement",
    "temps en mouvement",
    "duree en mouvement",
    "duration s",
    "duree s",
    "duree",
    "duration"
  );
  const elapsed = index("elapsed time", "temps ecoule", "duree ecoulee");
  const speed = index("vitesse km h", "vitesse moyenne km h", "average speed km h");
  const metersPerSecond = index(
    "average speed m s",
    "vitesse moyenne m s",
    ...(isStrava ? ["average speed", "vitesse moyenne"] : [])
  );
  const legacy = !isStrava && date < 0 && readDate(input[0][0]);
  if (legacy) {
    date = 0;
    type = 2;
  }
  if (
    date < 0 ||
    (!legacy && meters < 0 && km < 0 && !distances.length && (type < 0 || (moving < 0 && elapsed < 0))) ||
    (isStrava && type < 0)
  ) {
    throw new Error("Colonnes non reconnues. Choisis activities.csv ou un export NaTrack.");
  }
  const selectableUnit = !legacy && meters < 0 && km < 0 && distances.length === 1;
  const unit = distanceUnit || (isStrava ? "km" : "m");
  const lines = legacy ? input : input.slice(1);
  const rows = [];
  for (const row of lines) {
    const values = readDate(row[date]);
    const sport = normType((isStrava && row[preciseSport]) || row[type] || (!isStrava && "swim"));
    if (sport === "bike" && ["1", "oui", "vrai", "true", "yes"].includes(clean(row[indoor]))) continue;
    const external = row[id];
    if (!values || !sport || (isStrava && !external) || (external && !/^[1-9]\d{0,18}$/.test(external)))
      continue;

    const elapsed_s = secondsOf(row[elapsed]);
    const link = external ? {
      strava_activity_id: external,
      start_datetime: values.start_datetime,
      ...(values.start_datetime && elapsed_s > 0 && elapsed_s <= 4294967295 ? { elapsed_s } : {}),
    } : {};
    if (sport === "strength") {
      const duration_s = elapsed_s || secondsOf(row[moving]);
      if (duration_s > 0 && duration_s <= 4294967295) {
        rows.push({
          date: values.date,
          type: sport,
          distance: 0,
          duration_s,
          ...link,
        });
      }
      continue;
    }
    // Strava répète « Distance » : affichage en km, puis valeur brute en mètres.
    const rawMeters = distances.length > 1 ? row[distances[distances.length - 1]] : null;
    const metric = legacy ? row[1] : row[meters] || rawMeters;
    const distanceValue = metric
      ? numeric(metric)
      : km >= 0
        ? numeric(row[km]) * 1000
        : numeric(row[distances[0]]) * (unit === "km" ? 1000 : 1);
    const distance = isStrava ? Math.round(distanceValue) : distanceValue;
    if (!Number.isFinite(distance) || distance <= 0) continue;
    const kmh = numeric(row[speed]);
    const speedKmh = kmh > 0 ? kmh : numeric(row[metersPerSecond]) * 3.6;
    const duration_s =
      secondsOf(row[moving]) || elapsed_s || secondsFromSpeed(distance, speedKmh);
    rows.push({
      date: values.date,
      type: sport,
      distance,
      duration_s,
      ...link,
    });
  }
  return {
    rows,
    unit: selectableUnit && rows.some((r) => r.type !== "strength") ? unit : null,
    ignored: lines.length - rows.length,
    archive: isStrava,
    strava: isStrava || rows.some((r) => r.strava_activity_id),
  };
}
