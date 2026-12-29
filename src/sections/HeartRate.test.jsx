import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { apiGet, apiJson } from "../utils/api";
import { heartSeries, summarizeHeart } from "../utils/heartRate";
import { HeartRate } from "./HeartRate";

jest.mock("../utils/api", () => ({ apiGet: jest.fn(), apiJson: jest.fn() }));

const sessions = Array.from({ length: 6 }, (_, i) => ({
  id: String(i),
  type: "run",
  date: "2026-0" + (i + 1) + "-03",
  duration_s: 1800,
  distance: 5000,
  strava_activity_id: "strava-" + i,
  bpm: i < 3 ? 160 : 155,
  peak: 180,
}));
const readings = sessions.map(({ id, bpm, peak }) => ({ id, bpm, peak }));
const props = { sessions, rows: sessions, token: "fixture", period: { label: "2026" }, revision: 1 };

test("les moyennes ignorent les mesures absentes, la comparaison écarte les allures éloignées et les autres sports", () => {
  const summary = summarizeHeart(
    [
      ...sessions,
      { ...sessions[0], bpm: 0 },
      { ...sessions[0], bpm: null },
      { ...sessions[0], type: "walk", bpm: 60 },
      { ...sessions[0], duration_s: 3600, bpm: 120 },
      { ...sessions[1], duration_s: null, bpm: 130 },
    ],
    "run",
  );
  expect(summary.measured).toHaveLength(8);
  expect(summary.median).toBe(360);
  expect(summary.comparison.first).toMatchObject({ count: 3, bpm: 160 });
  expect(summary.comparison.last).toMatchObject({ count: 3, bpm: 155 });
  expect(summarizeHeart(sessions.slice(1), "run").comparison).toBeNull();
  expect(summarizeHeart([], "run")).toBeNull();
  expect(
    summarizeHeart(
      sessions.map((s) => ({ ...s, type: "strength", distance: 0 })),
      "strength",
    ).comparison.first.count,
  ).toBe(3);
  expect(heartSeries([sessions[0], sessions[5]]).map((b) => b.bpm)).toEqual([
    160,
    null,
    null,
    null,
    null,
    155,
  ]);
});

test("la sélection Tout sépare la marche et la course, les points sont accessibles et sans zéros fictifs", async () => {
  apiGet.mockResolvedValueOnce({
    enabled: true, connected: true, readings: [...readings, { id: "walk", bpm: 97, peak: null }],
  });
  render(
    <HeartRate {...props}
      rows={[...sessions, { ...sessions[0], id: "walk", type: "walk" }]}
    />,
  );
  expect(await screen.findByText("157,5", { selector: "strong" })).toBeVisible();
  expect(screen.getByText("−5")).toBeVisible();
  fireEvent.focus(screen.getByRole("button", { name: /janvier 2026/ }));
  expect(screen.getByText(/160 bpm · 1 séance/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("Sport du suivi cardiaque"), { target: { value: "walk" } });
  expect(screen.getByText("97")).toBeVisible();
  expect(screen.queryByText("−5")).toBeNull();
  expect(screen.getByText(/trois séances comparables/)).toBeVisible();
});

test("le suivi privé ne démarre qu’après activation, effacement à confirmer", async () => {
  apiGet.mockResolvedValueOnce({ connected: true, enabled: false, readings: [] });
  apiJson
    .mockResolvedValueOnce({ connected: true, enabled: true, readings, saved: 6 })
    .mockResolvedValueOnce({ enabled: false });
  render(<HeartRate {...props} />);
  const activate = await screen.findByText("Activer et importer");
  expect(apiJson).not.toHaveBeenCalled();
  fireEvent.click(activate);
  expect(await screen.findByText("157,5", { selector: "strong" })).toBeVisible();
  expect(apiJson).toHaveBeenCalledWith("POST", "/me/cardio/sync", { year: 2026, enable: true }, "fixture");
  fireEvent.click(screen.getByText("Gérer"));
  fireEvent.click(screen.getByText("Désactiver le suivi"));
  expect(apiJson).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Désactiver et supprimer"));
  expect(await screen.findByText("Activer et importer")).toBeVisible();
  expect(apiJson).toHaveBeenCalledWith("DELETE", "/me/cardio", null, "fixture");
  expect(screen.queryByText("157,5", { selector: "strong" })).toBeNull();
});

test("le bloc entier disparaît sans mesure sur la sélection et revient sur une séance mesurée", async () => {
  apiGet.mockResolvedValueOnce({ connected: true, enabled: true, readings });
  const { rerender } = render(<HeartRate {...props} />);
  expect(await screen.findByText("Gérer")).toBeVisible();
  for (const rows of [[], [{ id: "swim", type: "swim" }], [{ id: "other", type: "run" }]]) {
    rerender(<HeartRate {...props} rows={rows} />);
    expect(screen.queryByRole("region", { name: "Fréquence cardiaque" })).toBeNull();
    expect(screen.queryByText("Gérer")).toBeNull();
    expect(screen.queryByText("Privé")).toBeNull();
  }
  rerender(<HeartRate {...props} rows={[sessions[0]]} />);
  expect(screen.getByText("Gérer")).toBeVisible();
});

test("sans aucune mesure valide, la synchronisation reste accessible sans panneau vide", async () => {
  apiGet.mockResolvedValueOnce({ connected: true, enabled: true, readings: [{ id: "0", bpm: 0 }] });
  render(<HeartRate {...props} />);
  const manage = await screen.findByText("Gérer le suivi cardiaque");
  expect(screen.queryByRole("region", { name: "Fréquence cardiaque" })).toBeNull();
  fireEvent.click(manage);
  expect(screen.getByText("Actualiser depuis Strava")).toBeVisible();
});
