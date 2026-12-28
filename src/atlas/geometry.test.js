import { compareSplits, groupRoutes, heatLines, paceLabel, sameRoute, seriesFor, track } from "./geometry";
import { readRoute, urlFor } from "../utils/routing";
const points = [
  [45, 4],
  [45.01, 4],
  [45.01, 4.01],
];
const run = { type: "run", points, distance: 1900, shape: track(points).sample(32) };
test("les positions suivent la longueur des segments et gardent les extrémités", () => {
  const path = track(points);
  expect(path.length).toBeCloseTo(1898, -1);
  expect(path.at(0)).toEqual(points[0]);
  expect(path.at(1)).toEqual(points[2]);
  expect(path.at(0.5)[1]).toBe(4);
  expect(path.at(0.5)[0]).toBeCloseTo(45.0085, 4);
});
test("les comparaisons distinguent des circuits de même longueur, le sens et le sport", () => {
  const other = (p) => ({ ...run, shape: track(p).sample(32) });
  const close = other([
    [45, 4],
    [45.005, 4],
    [45.0101, 4],
    [45.01, 4.01],
  ]);
  expect(sameRoute(run, close)).toBe(true);
  for (const b of [
    other([...points].reverse()),
    other([
      [45, 4],
      [45, 4.01],
      [45.01, 4.01],
    ]),
    { ...run, type: "walk" },
    { ...run, distance: 2500 },
  ])
    expect(sameRoute(run, b)).toBe(false);
  expect(groupRoutes([run, close, { ...run, type: "swim" }]).map((g) => g.length)).toEqual([2, 1]);
});
test("une sortie récente loin du parcours habituel passe en tête, avec un tri par fréquence facultatif", () => {
  const recent = {
    ...run,
    id: "dernière",
    shape: track([
      [35.68, 139.76],
      [35.69, 139.76],
      [35.69, 139.77],
    ]).sample(32),
  };
  const rows = [recent, { ...run, id: "hier" }, { ...run, id: "avant-hier" }];
  const byDate = groupRoutes(rows);
  expect(byDate[0]).toEqual([recent]);
  expect(byDate[1].map((r) => r.id)).toEqual(["hier", "avant-hier"]);
  expect(groupRoutes(rows, true).map((group) => group.length)).toEqual([2, 1]);
  expect(rows[0]).toBe(recent);
});
test("fréquence par séance, sans compter deux fois une boucle", () => {
  const loop = { points: [...points, ...[...points].reverse()] };
  expect(heatLines([loop])[5]).toHaveLength(0);
  expect(heatLines([loop, loop])[5].length).toBeGreaterThan(0);
});
test("les vitesses absentes ne sont pas inventées et les écarts restent signés", () => {
  expect(paceLabel(299.8)).toBe("5′00″");
  expect(paceLabel(null)).toBe("—");
  expect(
    seriesFor([
      { d: 0, t: null },
      { d: 100, t: null },
    ])[0].pace,
  ).toBeNull();
  expect(
    seriesFor([
      { d: 0, t: 0 },
      { d: 100, t: 30 },
    ])[0].pace,
  ).toBe(300);
  expect(seriesFor([{ d: 0, v: 1 }], true)[0].pace).toBe(100);
  expect(compareSplits([300, 290, 295], [295, 305])).toEqual([
    { km: 1, current: 300, previous: 295, gain: -5, total: -5 },
    { km: 2, current: 290, previous: 305, gain: 15, total: 10 },
  ]);
});
test("le calendrier et la carte conservent les filtres uniquement sur les profils", () => {
  for (const view of ["calendrier", "carte"]) {
    const route = { path: "/user/membre", range: "all", mode: "land", view };
    window.history.replaceState({}, "", urlFor(route));
    expect(readRoute()).toEqual(route);
    expect(urlFor({ ...route, path: "/" })).toBe("/?mode=land&range=all");
  }
});
