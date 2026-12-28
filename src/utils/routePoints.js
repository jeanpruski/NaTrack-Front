import { decode } from "@mapbox/polyline";

// Strava fournit des polylignes E5. Valider les paires avant le décodage,
// car le décodeur tolère une dernière coordonnée incomplète.
export function routePoints(encoded) {
  if (typeof encoded !== "string" || !encoded.length || encoded.length > 1000000) return [];
  let size = 0;
  let values = 0;
  for (const char of encoded) {
    const code = char.charCodeAt(0);
    if (code < 63 || code > 126 || ++size > 6) return [];
    if (code < 95) {
      size = 0;
      values++;
    }
  }
  if (size || values % 2 || values < 4) return [];
  const points = decode(encoded);
  const [startY, startX] = points[0];
  if (points.some(([y, x]) => Math.abs(y) > 90 || Math.abs(x) > 180)) return [];
  return points.some(([y, x]) => y !== startY || x !== startX) ? points : [];
}
