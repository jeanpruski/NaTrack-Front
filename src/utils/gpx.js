// Seules les coordonnées du parcours sont partagées. Le fichier et ses métadonnées restent locaux.
export function pointsFromGPX(xml) {
  if (!xml || xml.length > 10 * 1024 * 1024 || /<!DOCTYPE|<!ENTITY/i.test(xml))
    throw new Error("Choisis un fichier GPX valide de 10 Mo maximum.");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.documentElement.localName !== "gpx" || doc.querySelector("parsererror"))
    throw new Error("Le fichier GPX est illisible.");
  let track = doc.getElementsByTagNameNS("*", "trkpt");
  if (!track.length) track = doc.getElementsByTagNameNS("*", "rtept");
  const points = [];
  for (let i = 0, n = Math.min(1800, track.length); i < n; i++) {
    const node = track[Math.round((i * (track.length - 1)) / Math.max(1, n - 1))];
    const pair = ["lat", "lon"].map((key) => {
      const value = node.getAttribute(key)?.trim();
      return value ? Math.round(Number(value) * 1e5) / 1e5 : NaN;
    });
    if (!pair.every(Number.isFinite) || Math.abs(pair[0]) > 90 || Math.abs(pair[1]) > 180)
      throw new Error("Coordonnées GPS invalides.");
    if (!i || pair.some((value, j) => value !== points.at(-1)[j])) points.push(pair);
  }
  if (points.length < 2) throw new Error("Aucun parcours exploitable dans ce fichier.");
  return points;
}
