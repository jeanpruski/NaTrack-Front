import dayjs from "dayjs";
import {
  activityYears,
  byRecent,
  filterYears,
  matchesSport,
  km,
  distanceLabel,
  personalFeed,
  getPeriod,
  normType,
  normalizeSession,
  statsFor,
  speed,
  recordsFor,
} from "./appUtils";
import { readActivities, readDate, secondsOf } from "./parseCSV";
import { toCSV } from "./downloadCSV";
import { parseModeParam, readRoute, routeForUser, urlFor } from "./routing";
import { rankingFor } from "../sections/GlobalDashboard";
import { chartData } from "../sections/Overview";

test("les kilomètres affichent deux décimales sans arrondir les mesures avant le cumul", () => {
  expect(distanceLabel(888)).toBe("888 m");
  expect(distanceLabel(5000)).toBe("5,00 km");
  expect(km(110815)).toBe("110,82");
  const rows = [1504, 1504].map((distance) => ({ type: "run", distance, date: "2026-03-01" }));
  expect(km(rows[0].distance)).toBe("1,50");
  expect(statsFor(rows).total).toBe(3008);
  expect(km(statsFor(rows).total)).toBe("3,01");
  expect(toCSV(rows)).toContain("1504");
});

test("la marche reste distincte dans les URL, les agrégats et le classement", () => {
  const people = [
    { id: "1", name: "Marie" },
    { id: "2", name: "Luc" },
  ];
  const rows = [
    { type: "Marche", distance: "5000", duration_s: "3600", user_id: 1, date: "2026-02-20" },
    { type: "run", distance: "7000", user_id: 2, date: "2026-02-19" },
    { type: "swim", distance: 500, duration_s: 600, user_id: 1, date: "2026-02-19" },
  ].map(normalizeSession);
  const stats = statsFor(rows);
  expect(recordsFor(rows)).toMatchObject({
    best: { walk: { distance: 5000 } },
    bestWeek: { distance: 12500 },
    longestStreak: 2,
  });
  expect(stats.total).toBe(12500);
  expect(stats.walk).toBe(5000);
  expect(stats.timedCount).toBe(2);
  expect(speed(stats.timedMeters, stats.seconds)).toBe("4,7 km/h");
  expect(speed(1500, null)).toBe("—");
  expect(rankingFor(people, rows)[0].id).toBe("2");
  expect(
    rankingFor(
      people,
      rows.filter((s) => s.type === "walk")
    )[0].id
  ).toBe("1");
  const period = getPeriod("month", dayjs("2026-02-25"));
  const chart = chartData(rows, period, "day");
  expect(chart).toHaveLength(28);
  expect(chart[19].walk).toBe(5);
  expect(chart[18].swim).toBe(0.5);
  expect(chartData(rows, period, "month")[0]).toMatchObject({ run: 7, walk: 5, swim: 0.5 });
  expect(normType("Ride")).toBe("bike");
  expect(parseModeParam("walk")).toBe("walk");
  window.history.replaceState({}, "", "/user/marie?mode=walk&range=2025");
  expect(urlFor(readRoute())).toBe("/user/marie?mode=walk&range=2025");
  window.history.replaceState({}, "", "/cards?card=open");
  expect(urlFor(readRoute())).toBe("/");
});

test("les années proposées suivent les dates des activités, sans doublons ni années vides", () => {
  const rows = ["2022-12-31", "2026-01-01", "2022-01-01", "2019-08-28"].map((date) => ({ date }));
  expect(activityYears(rows)).toEqual(["2026", "2022", "2019"]);
  expect(activityYears([])).toEqual([]);
  expect(getPeriod("2022")).toEqual({ label: "2022", from: "2022-01-01", to: "2022-12-31" });
});

test("les anciens liens de saison reviennent à l’année en cours en conservant le profil et le sport", () => {
  window.history.replaceState({}, "", "/user/marie?mode=walk&range=season%3A2");
  expect(readRoute().range).toBe(String(new Date().getFullYear()));
  expect(urlFor(readRoute())).toBe("/user/marie?mode=walk");
});

test("archives Strava en français, valeurs brutes, identifiants longs et durées en secondes", () => {
  const result = readActivities(
    "ID de l’activité,Date de l’activité,Nom de l’activité,Type d’activité,Temps écoulé,Distance,Durée de déplacement,Distance\n" +
      '12345678909876543,"27 déc. 2025, 09:00:00","Sortie, parc",Marche,3660,"5,32",3600,5324.8\n' +
      '45,"25 févr. 2025, 08:00:00",Test,Vélo,1800,14.20,1740,14200'
  );
  expect(result.ignored).toBe(0);
  expect(result.rows).toEqual([
    {
      type: "walk",
      distance: 5325,
      elapsed_s: 3660,
      duration_s: 3600,
      date: "2025-12-27",
      start_datetime: "2025-12-27 09:00:00",
      strava_activity_id: "12345678909876543",
    },
    { type: "bike", distance: 14200, duration_s: 1740, elapsed_s: 1800, date: "2025-02-25",
      start_datetime: "2025-02-25 08:00:00", strava_activity_id: "45" },
  ]);
});

test("exports Strava anglais, kilomètres et repli sur le temps écoulé", () => {
  const csv =
    "Activity ID,Activity Date,Activity Type,Distance,Moving Time,Elapsed Time\n" +
    '83,"Jan 3, 2026, 8:09:10 PM",Hike,4.12,0,3200\n' +
    '84,"Aug 7, 2026, 12:45:00 AM",Swim,1.25,1450,1900\n' +
    "85,2026-03-05,TrailRun,12,3750,4700";
  const { rows } = readActivities(csv);
  expect(rows[0]).toMatchObject({
    type: "walk",
    start_datetime: "2026-01-03 20:09:10",
    duration_s: 3200,
    distance: 4120,
  });
  expect(rows[1]).toMatchObject({ type: "swim", distance: 1250, start_datetime: "2026-08-07 00:45:00" });
  expect(rows[2].type).toBe("run");
  expect(
    readActivities("Activity ID,Activity Date,Activity Type,Distance\n11,2026-03-05,Walk,4120", "m").rows[0]
      .distance
  ).toBe(4120);
});

test("le CSV NaTrack garde la durée et supporte l’ancien format en mètres", () => {
  const rows = [
    {
      date: "2026-01-05",
      type: "walk",
      distance: 6159,
      duration_s: 4487,
      strava_activity_id: "4567890123456789",
    },
    { date: "2025-03-07", type: "swim", distance: 800, duration_s: null },
  ];
  expect(readActivities(toCSV(rows)).rows).toEqual(rows);
  expect(
    readActivities("Date;Métrage (m);Type;Durée (s)\n12/03/2026;4200;Marche;01:02:43").rows[0]
  ).toMatchObject({ date: "2026-03-12", type: "walk", distance: 4200, duration_s: 3763 });
  expect(readActivities("2026-12-03,5000,course").rows[0].type).toBe("run");
  expect(
    readActivities("Date,Distance,Type,Vitesse (km/h)\n2026-02-28,5000,Marche,5").rows[0].duration_s
  ).toBe(3600);
  expect(
    readActivities(
      "Activity ID,Activity Date,Activity Type,Distance,Average Speed\n11,2026-03-05,Walk,4,1.25"
    ).rows[0].duration_s
  ).toBe(3200);
  expect(readDate("2025-02-30")).toBeNull();
  expect(secondsOf("01:67")).toBeNull();
  expect(() => readActivities("Nom,Montant\nPierre,8")).toThrow();
});
test("renforcement seul ou en complément des sports à distance", () => {
  const members = [
    { id: "1", name: "Camille" },
    { id: "2", name: "Lou" },
  ];
  const rows = [
    { type: "WeightTraining", user_id: 1, duration_s: 2300, date: "2026-02-13" },
    { type: "Renforcement musculaire", user_id: 2, duration_s: 3100, distance: 45, date: "2026-02-12" },
  ].map(normalizeSession);
  expect(parseModeParam("strength")).toBe("strength");
  expect(rows[1]).toMatchObject({ type: "strength", distance: 0 });
  expect(statsFor(rows)).toMatchObject({
    distanceCount: 0,
    strength: 5400,
    seconds: 5400,
    longestStrength: 3100,
  });
  expect(recordsFor(rows)).toMatchObject({ bestWeek: { duration_s: 5400 }, longestStreak: 2 });
  expect(rankingFor(members, rows)[0]).toMatchObject({ id: "2", strength: 3100 });
  const mixed = [
    ...rows,
    normalizeSession({ type: "run", user_id: 1, duration_s: 1800, distance: 5000, date: "2026-02-11" }),
  ];
  const stats = statsFor(mixed);
  expect(stats).toMatchObject({
    total: 5000,
    seconds: 7200,
    distanceSeconds: 1800,
    distanceCount: 1,
    timedCount: 3,
  });
  expect(speed(stats.timedMeters, stats.distanceSeconds)).toBe("10 km/h");
  expect(recordsFor(mixed)).toMatchObject({
    bestWeek: { distance: 5000 },
    best: { strength: { duration_s: 3100 } },
  });
  expect(rankingFor(members, mixed)[0]).toMatchObject({ id: "1", distance: 5000 });
  expect(chartData(mixed, {}, "month", true)[0]).toMatchObject({ strength: 5400, run: 1800 });
  expect(chartData(mixed, {}, "month")[0]).toMatchObject({ strength: 0, run: 5 });
});

test("imports de musculation sans distance, repos inclus et réexport sans vitesse", () => {
  const csv =
    "Activity ID,Activity Date,Activity Type,Moving Time,Elapsed Time\n" +
    "10,2026-01-03,Weight Training,1200,2400\n11,2026-01-03,Workout,1200,2400\n" +
    "12,2026-01-04,Musculation,900,\n13,2026-01-04,Renforcement,0,0\n14,2026-01-05,Entraînement,1000,0";
  const { rows, ignored } = readActivities(csv);
  expect(ignored).toBe(1);
  expect(readActivities(csv).archive).toBe(true);
  expect(readActivities(toCSV(rows)).archive).toBe(false);
  expect(rows[0]).toMatchObject({
    type: "strength",
    duration_s: 2400,
    distance: 0,
    strava_activity_id: "10",
  });
  expect(rows[1]).toMatchObject({ type: "strength", duration_s: 2400, distance: 0 });
  expect(rows[2].duration_s).toBe(900);
  expect(rows[3]).toMatchObject({ type: "strength", duration_s: 1000, distance: 0 });
  expect(toCSV(rows)).toContain('"","strength","2400","","10"');
  expect(readActivities(toCSV(rows)).rows).toEqual(rows);
  expect(readActivities("Date;Type;Durée\n2026-01-05;Renfo;00:25:00").rows[0]).toMatchObject({
    distance: 0,
    duration_s: 1500,
  });
});
test("le Pilates des exports Strava compte en renforcement sans ajouter de kilomètres", () => {
  const { rows, ignored } = readActivities(
    "Activity ID,Activity Date,Activity Type,Moving Time,Elapsed Time,Distance\n" +
      "15,2026-03-01,Pilates,1200,1800,0.04\n16,2026-03-02,Pilates,900,,"
  );
  expect(ignored).toBe(0);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatchObject({
    type: "strength",
    duration_s: 1800,
    distance: 0,
    strava_activity_id: "15",
  });
  expect(rows[1]).toMatchObject({ type: "strength", duration_s: 900, distance: 0 });
});
test("les courses incomplètes restent comptées sans fausser les vitesses", () => {
  const { rows, ignored } = readActivities(
    "Date;Type;Distance (km);Durée (s);Vitesse (km/h)\n" +
      "2026-12-01;Course;5;;\n2026-12-02;Course;6;;12\n2026-12-03;Course;7;2100;\n" +
      "2026-12-04;Course;2;absente;0\n2026-12-05;Course;2;;0,0000001"
  );
  expect(ignored).toBe(0);
  expect(rows.map((r) => r.duration_s)).toEqual([null, 1800, 2100, null, null]);
  const stats = statsFor(rows);
  expect(stats.total).toBe(22000);
  expect(speed(stats.timedMeters, stats.distanceSeconds)).toBe("12 km/h");
  expect(normalizeSession({ type: "run", distance: 5000, speed_kmh: 10 }).duration_s).toBe(1800);
  expect(readActivities(toCSV(rows)).rows).toEqual(rows);
});

test("le mois de l’accueil et l’année des autres pages suivent le passage en janvier", () => {
  jest.useFakeTimers();
  try {
    jest.setSystemTime(new Date(2026, 11, 31, 23, 59));
    window.history.replaceState({}, "", "/");
    expect(getPeriod(readRoute().range).from).toBe("2026-12-01");
    jest.setSystemTime(new Date(2027, 0, 1));
    for (const path of ["/", "/activites", "/classement", "/user/marie"]) {
      window.history.replaceState({}, "", path);
      expect(routeForUser(readRoute())).toEqual({ path, mode: "all", range: path === "/" ? "month" : "2027" });
      expect(urlFor(readRoute())).toBe(path);
    }
    expect(filterYears([], [])).toEqual(["2027"]);
    expect(filterYears([{ date: "2026-03-16" }], [{ date: "2024-01-02" }])).toEqual(["2027", "2026", "2024"]);
    window.history.replaceState({}, "", "/?mode=land&range=all");
    expect(readRoute()).toEqual({ path: "/", mode: "land", range: "all" });
    expect(urlFor(readRoute())).toBe("/?mode=land&range=all");
    expect(urlFor({ ...readRoute(), range: "month" })).toBe("/?mode=land");
    window.history.replaceState({}, "", "/?range=2027");
    expect(readRoute().range).toBe("2027");
    expect(urlFor(readRoute())).toBe("/?range=2027");
  } finally {
    jest.useRealTimers();
  }
});

test("l’accueil démarre sur Tout et les autres pages suivent le sport du compte", () => {
  for (const href of ["/", "/activites", "/classement", "/user/marie", "/user/marie?vue=calendrier", "/user/marie?vue=carte"]) {
    window.history.replaceState({}, "", href);
    const selection = readRoute();
    for (const sport of ["all", "land", "run", "walk", "swim", "bike", "strength"]) {
      const expected = href === "/" || (selection.view === "carte" && sport === "strength") ? "all" : sport;
      expect(routeForUser(selection, { preferred_sport: sport }).mode).toBe(expected);
    }
    expect(routeForUser(selection, null).mode).toBe("all");
    expect(routeForUser(selection, { preferred_sport: "unknown" }).mode).toBe("all");
    expect(urlFor(selection)).toBe(href);
  }
});

test("lien partagé, filtre Tout explicite et navigation priment sur la préférence", () => {
  const user = { preferred_sport: "walk" };
  for (const mode of ["all", "land", "run", "swim", "strength"]) {
    window.history.replaceState({}, "", "/?mode=" + mode + "&range=month");
    const selection = readRoute();
    expect(routeForUser(selection, user).mode).toBe(mode);
    const url = urlFor({ ...selection, path: "/classement" });
    expect(url).toBe("/classement?mode=" + mode + "&range=month");
    window.history.replaceState({}, "", url);
    expect(routeForUser(readRoute(), user).mode).toBe(mode);
  }
  window.history.replaceState({}, "", "/?mode=invalide");
  expect(routeForUser(readRoute(), user).mode).toBe("all");
  expect(urlFor(readRoute())).toBe("/");
});

test("Tout est le filtre initial et Terrestre conserve les courses et marches", () => {
  window.history.replaceState({}, "", "/");
  expect(routeForUser(readRoute())).toEqual({ path: "/", mode: "all", range: "month" });
  expect(urlFor(readRoute())).toBe("/");
  const data = ["run", "walk", "swim", "strength"].map((type, i) => ({
    type, date: "2026-03-16", user_id: "a", distance: i === 3 ? 0 : (i + 1) * 1000, duration_s: 120
  }));
  const land = data.filter((s) => matchesSport(s.type, "land"));
  expect(land.map((s) => s.type)).toEqual(["run", "walk"]);
  expect(statsFor(land)).toMatchObject({ total: 3000, seconds: 240 });
  expect(rankingFor([{ id: "a", name: "A" }], land)[0]).toMatchObject({ distance: 3000, count: 2 });
  expect(chartData(land, {}, "day")[0]).toMatchObject({ run: 1, walk: 2, swim: 0, strength: 0 });
  for (const mode of ["all", "land", "run", "walk", "swim", "strength"]) {
    const route = { path: "/user/marie", mode, range: "2026" };
    window.history.replaceState({}, "", urlFor(route));
    expect(readRoute()).toEqual(route);
  }
  expect(matchesSport("swim", "all")).toBe(true);
  expect(normType("land")).toBeNull();
});

test("l’historique connecté utilise les séances du propriétaire sans doublon ni fuite dans le classement", () => {
  const manual = { id: "1", user_id: "a", date: "2026-02-01" };
  const shared = { id: "2", user_id: "a", date: "2026-02-05", from_archive: true };
  const detail = { id: "2", user_id: "a", date: "2026-02-05", strava_activity_id: "54" };
  const own = { ...detail, id: "3", date: "2026-02-06", strava_activity_id: "55" };
  const other = { ...detail, id: "4", user_id: "b" };
  const team = [shared, manual];
  expect(personalFeed(team, [manual, detail, own, other], "a")).toEqual([own, detail, manual]);
  expect(personalFeed(team, [own, detail], "b")).toEqual(team);
  expect(team).toEqual([shared, manual]);
});

test("un résumé public synchronisé compte une seule fois et seul son auteur voit le détail", () => {
  const summary = normalizeSession({
    id: "session", user_id: 1, date: "2026-03-04", type: "run", distance: 3000, synced: 1,
  });
  const detail = normalizeSession({ ...summary, strava_activity_id: "99", summary_public: 1 });
  expect(summary.synced).toBe(true);
  expect(normalizeSession({ ...summary, synced: "0" }).synced).toBe(false);
  expect(personalFeed([summary], [detail], "1")).toEqual([detail]);
  expect(personalFeed([summary], [detail], "2")).toEqual([summary]);
  expect(statsFor(personalFeed([summary], [detail], "1")).total).toBe(3000);
});

test("vélo extérieur, CSV Strava, classements et filtres GPS", () => {
  for (const sport of ["Vélo", "VTT", "GravelRide", "MountainBikeRide"]) expect(normType(sport)).toBe("bike");
  for (const sport of ["EBikeRide", "Vélo électrique", "VirtualRide", "EMountainBikeRide", "IndoorRide"])
    expect(normType(sport)).toBeNull();
  const csv = "Activity ID,Activity Date,Activity Type,Sport Type,Trainer,Distance\n" +
    "1,2026-03-12,Ride,Ride,false,20\n2,2026-03-12,Ride,VirtualRide,false,12\n" +
    "3,2026-03-12,Ride,Ride,true,7\n4,2026-03-12,Ride,EBikeRide,false,12";
  const { rows } = readActivities(csv);
  expect(rows).toHaveLength(1);
  expect(statsFor(rows)).toMatchObject({ bike: 20000, total: 20000 });
  expect(matchesSport("bike", "land")).toBe(false);
  expect(matchesSport("bike", "all")).toBe(true);
  expect(rankingFor([{ id: "a" }], [{ ...rows[0], user_id: "a" }])[0].bike).toBe(20000);
});

test("les activités récentes suivent la date puis le rang horaire, même après connexion", () => {
  const date = "2026-03-01";
  const team = [
    { date, id: "z", recent_order: 2 },
    { date, id: "a", recent_order: 1 },
    { date: "2026-03-02", id: "b", recent_order: 3 },
  ];
  expect([...team].sort(byRecent).map(r => r.id)).toEqual(["b", "a", "z"]);
  const detail = { date, user_id: "1", strava_activity_id: "12", id: "z", recent_order: 1 };
  const hidden = { ...detail, id: "c", recent_order: 1.5 };
  expect(personalFeed(team, [detail, hidden], "1").map(r => r.id)).toEqual(["b", "a", "c", "z"]);
});
