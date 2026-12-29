import { runningRecords, sessionEfforts } from "../utils/runningRecords";

const november = {
  id: "n",
  type: "run",
  distance: 10275,
  duration_s: 3346,
  date: "2026-11-15",
  run_efforts: { 5000: 1600, 10000: 3238 },
};
const june = {
  id: "j",
  type: "run",
  distance: 10000,
  duration_s: 3443,
  date: "2026-06-07",
  run_efforts: { 10000: 3442 },
};

test("le meilleur 10 km peut se trouver dans une séance plus longue et reste associé à la bonne fiche", () => {
  const best = (rows) => runningRecords(rows).find((record) => record.title === "10 km");
  expect(best([november, june])).toMatchObject({ row: november, value: "53 min 58 s" });
  expect(best([june])).toMatchObject({ row: june, value: "57 min 22 s" });
  expect(sessionEfforts(november)).toContainEqual({ title: "10 km", value: "53 min 58 s" });
});

test("une mesure exacte est comparée aux saisies de la même distance, sans extrapolation", () => {
  const manual = { type: "run", distance: 10000, duration_s: 3111 };
  const near = { ...manual, distance: 10124, duration_s: 3045 };
  const marathon = {
    ...november,
    distance: 42400,
    duration_s: 16000,
    run_efforts: { 10000: 3077, 42195: 15900 },
  };
  expect(runningRecords([november, manual, near]).find((r) => r.title === "10 km").row).toBe(manual);
  expect(runningRecords([manual, marathon]).map((r) => r.row)).toEqual([marathon, marathon]);
  expect(runningRecords([near])).toEqual([{ row: near, title: "10,12 km", value: "50 min 45 s" }]);
  expect(
    runningRecords([
      { ...manual, duration_s: null },
      { ...manual, distance: 9999 },
      { ...november, type: "walk" },
    ]),
  ).toEqual([]);
  expect(sessionEfforts({ ...november, distance: 4000 })).toEqual([]);
  expect(sessionEfforts({ ...november, run_efforts: { 5000: -1, 10000: 0 } })).toEqual([]);
});
