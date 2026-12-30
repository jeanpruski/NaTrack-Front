import { act, renderHook, waitFor } from "@testing-library/react";
import { encode } from "@mapbox/polyline";
import { apiGet } from "../utils/api";
import { useTracks } from "./useTracks";

jest.mock("../utils/api", () => ({ apiGet: jest.fn() }));

test("le récap Tout affiche les GPS de l’année choisie avant la fin de l’historique", async () => {
  const history = [
    { id: "a", date: "2026-03-10", type: "run", strava_activity_id: "1" },
    { id: "b", date: "2025-03-10", type: "walk", strava_activity_id: "2" },
  ];
  const polyline = encode([[45, 4], [45.01, 4.01]]);
  let finish;
  const delayed = new Promise(resolve => { finish = resolve; });
  apiGet.mockResolvedValueOnce([{ id: "b", polyline }]).mockReturnValueOnce(delayed);
  const { result, rerender } = renderHook(
    year => useTracks(history, "token", true, 0, null, year),
    { initialProps: "2025" },
  );
  expect(result.current.loadingFor([history[1]])).toBe(true);
  expect(result.current.loadingFor([{ ...history[1], type: "strength" }])).toBe(false);
  expect(result.current.loadingFor([{ type: "walk", date: "2025-03-10" }])).toBe(false);
  await waitFor(() => expect(result.current.allRoutes.map(r => r.id)).toEqual(["b"]));
  expect(apiGet.mock.calls[0][0]).toBe("/me/route-previews?year=2025");
  expect(result.current.loading).toBe(true);
  expect(result.current.loadingFor([history[1]])).toBe(false);
  expect(result.current.loadingFor([history[0]])).toBe(true);
  const first = result.current.results;
  rerender("2026");
  await act(async () => finish([{ id: "a", polyline }]));
  expect(result.current.allRoutes.map(r => r.id)).toEqual(["a", "b"]);
  expect(first.size).toBe(1);
  expect(result.current.loading).toBe(false);
  expect(apiGet).toHaveBeenCalledTimes(2);
});
