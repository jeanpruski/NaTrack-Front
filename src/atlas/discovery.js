import { track } from "./geometry";

// Cases cartésiennes de 64 m sur la sphère, y compris au changement de longitude.
// Seules les coordonnées déjà autorisées sont traitées, en mémoire dans cet onglet.
const radius = 6371000,
  radians = Math.PI / 180;
function xyz([lat, lon]) {
  const horizontal = radius * Math.cos(lat * radians);
  return [
    horizontal * Math.cos(lon * radians),
    horizontal * Math.sin(lon * radians),
    radius * Math.sin(lat * radians),
  ];
}
const cell = ([x, y, z]) => (Math.floor(x / 64) * 200000 + Math.floor(y / 64)) * 200000 + Math.floor(z / 64);
// Les clés sont des nombres exacts pour la grille utilisée (au plus 4 × 10¹⁵).
const key = (x, y, z) => (x * 200000 + y) * 200000 + z;
const offsets = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => key(x, y, z))));
const gap2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
function known(index, p) {
  const id = cell(p);
  for (const delta of offsets) {
    const bucket = index.get(id + delta);
    if (bucket && bucket.some((q) => gap2(p, q) < 35 ** 2)) return true;
  }
  return false;
}
function remember(index, p) {
  const k = cell(p),
    bucket = index.get(k);
  if (!bucket) index.set(k, [p]);
  else if (!bucket.some((q) => gap2(q, p) < 6 ** 2)) bucket.push(p);
}

// Les lignes sont triées de la plus récente à la plus ancienne par useAppData.
// Comparer une séance à son passé uniquement, jamais aux autres sports ou à elle-même.
export function discoveries(history) {
  const indexes = new Map(),
    result = new Map();
  for (let i = history.length - 1; i >= 0; i--) {
    const row = history[i],
      route = track(row.points);
    if (!(route.length > 0)) continue;
    if (!indexes.has(row.type)) indexes.set(row.type, new Map());
    const index = indexes.get(row.type),
      first = !index.size;
    const steps = Math.max(2, Math.min(12000, Math.ceil(route.length / 15)));
    const points = route.sample(steps),
      vectors = points.map(xyz);
    // Les zones de confidentialité ou les interruptions du GPS ne sont pas extrapolées.
    const length = Math.min(row.distance || route.length, route.length);
    const parts = [];
    let start = null;
    for (let j = 0; j <= steps; j++) {
      const fresh = !known(index, vectors[j]);
      if (fresh && start === null) start = j;
      if (start !== null && (!fresh || j === steps)) {
        const end = fresh ? j : j - 1;
        if (first || ((end - start) * length) / steps >= 60) {
          parts.push({
            from: (length * start) / steps,
            to: (length * end) / steps,
            points: points.slice(start, end + 1),
          });
        }
        start = null;
      }
    }
    for (const vector of vectors) remember(index, vector);
    result.set(String(row.id), {
      first,
      length,
      parts,
      fresh: parts.reduce((sum, p) => sum + p.to - p.from, 0),
    });
  }
  return result;
}
