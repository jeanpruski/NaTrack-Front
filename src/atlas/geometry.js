import { number } from "../utils/appUtils";

export const paceLabel = (seconds) => {
  const s = Math.round(seconds);
  return s > 0 && Number.isFinite(s) ? Math.floor(s / 60) + "′" + String(s % 60).padStart(2, "0") + "″" : "—";
};
export const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + number(Math.abs(n), 0) + " s";

export function metres(a, b) {
  const k = Math.PI / 180;
  const h =
    Math.sin(((b[0] - a[0]) * k) / 2) ** 2 +
    Math.cos(a[0] * k) * Math.cos(b[0] * k) * Math.sin(((b[1] - a[1]) * k) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

// Interpolation le long du trajet, indépendamment de la fréquence des points GPS.
export function track(points) {
  const distances = [0];
  for (let i = 1; i < points.length; i++) distances.push(distances[i - 1] + metres(points[i - 1], points[i]));
  const length = distances.at(-1);
  function at(ratio) {
    const target = Math.min(1, Math.max(0, ratio)) * length;
    let lo = 0,
      hi = points.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (distances[mid] < target) lo = mid;
      else hi = mid;
    }
    const f = (target - distances[lo]) / (distances[hi] - distances[lo] || 1);
    return points[lo].map((v, i) => v + (points[hi][i] - v) * f);
  }
  return { length, at, sample: (n) => Array.from({ length: n + 1 }, (_, i) => at(i / n)) };
}

export function sameRoute(a, b) {
  if (a.type !== b.type || !a.distance || !b.distance || !a.shape || !b.shape) return false;
  if (Math.abs(a.distance - b.distance) > Math.max(65, Math.min(a.distance, b.distance) * 0.045))
    return false;
  const threshold = Math.min(150, Math.max(55, a.distance * 0.015));
  if (metres(a.shape[0], b.shape[0]) > threshold || metres(a.shape.at(-1), b.shape.at(-1)) > threshold)
    return false;
  const gaps = a.shape.map((pt, i) => metres(pt, b.shape[i]));
  return (
    gaps.every((d) => d < 2.5 * threshold) && gaps.filter((d) => d < threshold).length >= gaps.length * 0.9
  );
}

export function groupRoutes(rows, frequentFirst = false) {
  const groups = [];
  for (const row of rows) {
    const group = groups.find((g) => sameRoute(g[0], row));
    if (group) group.push(row);
    else groups.push([row]);
  }
  return frequentFirst ? groups.sort((a, b) => b.length - a.length) : groups;
}

// Un seul passage par séance dans chaque case, y compris pour un aller-retour.
export function heatLines(rows) {
  const visits = new Map();
  const lines = rows.map((row) => {
    const route = track(row.points);
    const points = route.sample(Math.max(8, Math.min(600, Math.ceil(route.length / 50))));
    const cells = points.map(([lat, lng]) => Math.floor(lat * 1112) + ":" + Math.floor(lng * 1112));
    for (const cell of new Set(cells)) visits.set(cell, (visits.get(cell) || 0) + 1);
    return { points, cells };
  });
  let max = 2;
  for (const n of visits.values()) max = Math.max(max, n);
  const buckets = Array.from({ length: 6 }, () => []);
  for (const { points, cells } of lines) {
    let last = -1;
    for (let i = 1; i < points.length; i++) {
      const k = Math.round((5 * (visits.get(cells[i]) - 1)) / (max - 1));
      if (k !== last) buckets[k].push([points[i - 1]]);
      buckets[k].at(-1).push(points[i]);
      last = k;
    }
  }
  return buckets;
}

export function thumbnail(points) {
  const factor = Math.cos((points[0][0] * Math.PI) / 180);
  const coords = points.map(([y, x]) => [x * factor, -y]);
  let x = Infinity,
    y = Infinity,
    xmax = -Infinity,
    ymax = -Infinity;
  for (const [a, b] of coords) {
    x = Math.min(x, a);
    y = Math.min(y, b);
    xmax = Math.max(xmax, a);
    ymax = Math.max(ymax, b);
  }
  const w = xmax - x,
    h = ymax - y;
  const scale = 91 / Math.max(w, h, 1e-8);
  return coords
    .map(([a, b]) =>
      [(50 + (a - x - w / 2) * scale).toFixed(1), (50 + (b - y - h / 2) * scale).toFixed(1)].join(","),
    )
    .join(" ");
}

export function seriesFor(samples, swim = false) {
  const factor = swim ? 100 : 1000;
  return samples.map((s, i) => {
    const a = samples[Math.max(i - 3, 0)],
      b = samples[Math.min(i + 3, samples.length - 1)];
    const speed = s.v > 0 ? s.v : a.t != null && b.t > a.t ? (b.d - a.d) / (b.t - a.t) : null;
    return { ...s, pace: speed > 0.25 && speed < 20 ? factor / speed : null };
  });
}

export function compareSplits(current, previous) {
  let total = 0;
  return current.slice(0, previous.length).map((time, i) => {
    const gain = previous[i] - time;
    total += gain;
    return { km: i + 1, current: time, previous: previous[i], gain, total };
  });
}
