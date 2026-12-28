import { pointsFromGPX } from "./gpx";

test("le GPX conserve seulement les coordonnées du parcours et ses extrémités", () => {
  const track = Array.from({ length: 2200 }, (_, i) =>
    `<trkpt lat="42" lon="${i / 1000}"><time>2026-01-01</time></trkpt>`
  ).join("");
  const points = pointsFromGPX(`<gpx xmlns="urn:example"><trk><trkseg>${track}</trkseg></trk></gpx>`);
  expect(points).toHaveLength(1800);
  expect(points[0]).toEqual([42, 0]);
  expect(points.at(-1)).toEqual([42, 2.199]);
  expect(pointsFromGPX('<gpx><rtept lat="1" lon="2"/><rtept lat="2" lon="3"/></gpx>')).toEqual([[1, 2], [2, 3]]);
});

test("refuse les documents incomplets et les positions GPS invalides", () => {
  for (const xml of ["", "<gpx/>", "<gpx><trkpt/></gpx>", '<gpx><trkpt lat="100" lon="20"/></gpx>',
    '<gpx><trkpt lat="1" lon="2"/><trkpt lat="1" lon="2"/></gpx>', "<!DOCTYPE gpx><gpx/>"])
    expect(() => pointsFromGPX(xml)).toThrow();
});
