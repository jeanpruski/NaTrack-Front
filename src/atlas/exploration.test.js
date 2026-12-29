import { discoveries } from "./discovery";
import { cityIndex, groupLocations, locateRoute, localSpots } from "./geography";
import { getPeriod, statsFor } from "../utils/appUtils";
import { readRoute, urlFor } from "../utils/routing";
import { metric, yearBars } from "./Reports";

const run = {
  id: "old",
  type: "run",
  date: "2025-03-08",
  points: [
    [45, 4],
    [45.01, 4],
  ],
  distance: 1100,
};
test("les découvertes tiennent compte de l’historique, du sens inverse et du bruit GPS", () => {
  const back = {
    ...run,
    id: "return",
    date: "2026-03-01",
    points: [
      [45.01, 4.0001],
      [45, 4.0001],
    ],
  };
  const longer = {
    ...run,
    id: "more",
    date: "2026-03-02",
    points: [
      [45, 4],
      [45.02, 4],
    ],
    distance: 2200,
  };
  const walk = { ...run, id: "walk", type: "walk", date: "2026-03-03" };
  const paths = discoveries([walk, longer, back, run]);
  expect(paths.get("old").first).toBe(true);
  expect(paths.get("old").fresh).toBeCloseTo(1100, 0);
  expect(paths.get("return").fresh).toBe(0);
  expect(paths.get("more").fresh).toBeGreaterThan(1000);
  expect(paths.get("more").fresh).toBeLessThan(1120);
  expect(paths.get("more").parts).toHaveLength(1);
  expect(paths.get("walk").first).toBe(true);
});
test("une portion masquée ne rajoute pas de kilomètres, les coordonnées identiques sont écartées", () => {
  const paths = discoveries([
    { ...run, distance: 2500 },
    {
      ...run,
      id: "zero",
      points: [
        [45, 4],
        [45, 4],
      ],
    },
  ]);
  expect(paths.get("old").fresh).toBeLessThan(1120);
  expect(paths.has("zero")).toBe(false);
});
test("localisation hors ligne par majorité, exclusion des quartiers et des points trop éloignés", () => {
  const nearest = cityIndex(
    "45000\t4000\tFR\tCentre\t8000\n45002\t4000\tfr\tQuartier\t2000\n46000\t4000\tCH\tEst\t10000",
  );
  expect(nearest([45.002, 4]).name).toBe("Centre");
  expect(nearest([45.002, 4], 1100, true).name).toBe("Quartier");
  expect(nearest([30, 4])).toBeNull();
  const city = locateRoute(
    {
      ...run,
      points: [
        [46, 4],
        [45, 4],
        [45.002, 4],
      ],
    },
    nearest,
  );
  expect(city.name).toBe("Centre");
  const rows = [run, { ...run, id: "b" }, { ...run, id: "c", distance: 8000 }, { ...run, id: "d" }];
  const locations = new Map([
    ["old", city],
    ["b", city],
    ["c", nearest([46, 4])],
  ]);
  const groups = groupLocations(rows, locations);
  expect(groups.map((g) => g.rows.length)).toEqual([2, 1]);
  expect(groupLocations(rows, locations, false, true)[0].name).toBe("Est");
  expect(groupLocations(rows, locations, true)[0].code).toBe("FR");
  expect(localSpots(groups[0], nearest)[0].rows).toHaveLength(2);
  expect(nearest.labels([44, 3, 47, 5], 12)).toHaveLength(3);
});
test("les bilans comptent les saisies sans temps et ne transforment pas le renforcement en km", () => {
  const rows = [run, { type: "strength", date: "2025-03-22", duration_s: 1620 }];
  expect(metric(statsFor(rows), true)).toBe(1620);
  expect(yearBars(rows, false)[2].value).toBe(1100);
  expect(yearBars(rows, true)[2].value).toBe(1620);
  expect(yearBars(rows, true)[2].rows).toHaveLength(2);
  expect(yearBars([], true)).toHaveLength(12);
});
test("les liens du bilan respectent la période, le profil et les mois bissextiles", () => {
  for (const view of ["chemins", "villes", "lieu", "mensuel", "annuel"]) {
    const route = { path: "/user/membre", range: view === "annuel" ? "2024" : "2024-02", view, mode: "land" };
    window.history.replaceState({}, "", urlFor(route));
    expect(readRoute()).toEqual(route);
    expect(urlFor({ ...route, path: "/" })).not.toContain("vue=");
  }
  expect(getPeriod("2024-02")).toMatchObject({ from: "2024-02-01", to: "2024-02-29" });
});
