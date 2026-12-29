import { metres } from "./geometry";

const zone = (lat, lng) => Math.floor(lat * 4) * 1500 + Math.floor(lng * 4);
export function cityIndex(text) {
  const grid = new Map();
  for (const line of text.trim().split("\n")) {
    const [y, x, code, name, people] = line.split("\t");
    if (!name || !code) continue;
    const point = [+y / 1000, +x / 1000],
      slot = zone(...point);
    if (!grid.has(slot)) grid.set(slot, []);
    grid
      .get(slot)
      .push({
        point,
        people: Number(people) || 0,
        code: code.toUpperCase(),
        district: code !== code.toUpperCase(),
        name,
        id: y + ":" + x + ":" + code,
      });
  }
  if (!grid.size) throw new Error("Catalogue vide");
  const nearest = (point, limit = 20000, districts = false) => {
    const [y, x] = point,
      slot = zone(y, x);
    const extent = Math.ceil(
      limit / (27700 * Math.max(0.01, Math.cos(((Math.abs(y) + 0.25) * Math.PI) / 180))),
    );
    let near = null,
      distance = limit;
    for (let i = -1; i <= 1; i++)
      for (let j = -extent; j <= extent; j++) {
        const delta = x + j / 4 >= 180 ? -1440 : x + j / 4 < -180 ? 1440 : 0;
        const bucket = grid.get(slot + i * 1500 + j + delta);
        if (!bucket) continue;
        for (const city of bucket) {
          if (city.district && !districts) continue;
          const d = metres(point, city.point);
          if (d < distance) {
            near = city;
            distance = d;
          }
        }
      }
    return near;
  };
  nearest.labels = ([south, west, north, east], zoom) => {
    if (zoom < 6 || east - west > 25 || north - south > 25) return [];
    const list = [];
    const minPopulation = zoom >= 11 ? 0 : zoom >= 9 ? 8000 : zoom >= 8 ? 25000 : 90000;
    for (let i = Math.floor(south * 4); i <= Math.floor(north * 4); i++) {
      for (let j = Math.floor(west * 4); j <= Math.floor(east * 4); j++) {
        for (const town of grid.get(i * 1500 + j) || []) {
          if (town.people >= minPopulation && (!town.district || zoom >= 12)) list.push(town);
        }
      }
    }
    return list.sort((a, b) => b.people - a.people).slice(0, 250);
  };
  return nearest;
}

// Une sortie = une ville, celle qui est la plus proche le long du trajet
// au plus grand nombre de points régulièrement espacés.
export function locateRoute(row, nearest) {
  const pts = row.shape || row.points;
  const hits = new Map();
  for (let i = 0; i < pts.length; i += Math.max(1, Math.floor(pts.length / 10))) {
    const city = nearest(pts[i]);
    if (city) hits.set(city, (hits.get(city) || 0) + 1);
  }
  return [...hits.keys()].sort((a, b) => hits.get(b) - hits.get(a))[0] || null;
}
const regions =
  typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames("fr", { type: "region" }) : null;
export const countryName = (code) => regions?.of(code) || code;
export function groupLocations(rows, locations, countries = false, byKm = false) {
  const result = new Map();
  for (const row of rows) {
    const city = locations.get(String(row.id));
    if (!city) continue;
    const { id, code, name, point } = city,
      k = countries ? code : id;
    if (!result.has(k))
      result.set(k, {
        id: k,
        name: countries ? countryName(code) : name,
        code,
        point,
        rows: [],
        distance: 0,
      });
    const place = result.get(k);
    place.rows.push(row);
    place.distance += row.distance || 0;
  }
  return Array.from(result.values()).sort(
    (a, b) =>
      (byKm ? b.distance - a.distance : b.rows.length - a.rows.length) || a.name.localeCompare(b.name, "fr"),
  );
}
export function localSpots(city, nearest) {
  const sectors = new Map();
  // Regrouper les passages par secteur d'environ 600 mètres. Les allers-retours
  // comptent une seule fois par séance, même si le tracé recoupe la même rue.
  for (const row of city.rows) {
    for (const point of row.shape || row.points) {
      const x = Math.round((point[1] - city.point[1]) * Math.cos((city.point[0] * Math.PI) / 180) * 185);
      const y = Math.round((point[0] - city.point[0]) * 185);
      const key = x + ":" + y;
      if (!sectors.has(key)) sectors.set(key, { point, rows: new Set(), id: key });
      sectors.get(key).rows.add(row);
    }
  }
  const picked = [];
  for (const area of Array.from(sectors.values()).sort((a, b) => b.rows.size - a.rows.size)) {
    if (picked.some((p) => metres(area.point, p.point) < 900)) continue;
    const local = nearest(area.point, 1100, true);
    const dist = metres(area.point, city.point);
    const direction = Math.atan2(
      area.point[0] - city.point[0],
      (area.point[1] - city.point[1]) * Math.cos((city.point[0] * Math.PI) / 180),
    );
    const dir = ["est", "nord-est", "nord", "nord-ouest", "ouest", "sud-ouest", "sud", "sud-est"][
      (Math.round((direction * 4) / Math.PI) + 8) % 8
    ];
    const label = local && local.id !== city.id ? local.name : dist < 600 ? "Centre" : `Secteur ${dir}`;
    const name = picked.some((p) => p.name === label) ? label + " · " + (picked.length + 1) : label;
    picked.push({ ...area, name, rows: [...area.rows] });
    if (picked.length === 5) break;
  }
  return picked;
}
