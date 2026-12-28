import { encode } from "@mapbox/polyline";
import { routePoints } from "./routePoints";

test("restitue les coordonnées GPS Strava avec leur précision E5", () => {
  expect(routePoints("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
    [38.5, -120.2],
    [40.7, -120.95],
    [43.252, -126.453],
  ]);
});

test("écarte les tracés absents, incomplets, fixes ou hors limites", () => {
  for (const invalid of [null, "", "??", "????", "??_?", "????_", "abc!", "abc", encode([[0, 0], [91, 1]])]) {
    expect(routePoints(invalid)).toEqual([]);
  }
});
