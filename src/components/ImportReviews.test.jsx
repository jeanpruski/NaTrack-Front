import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ImportReviews, ReviewButton } from "./ImportReviews";
import { apiJson } from "../utils/api";
import { importBatches } from "../utils/importBatches";

jest.mock("../utils/api", () => ({ apiJson: jest.fn() }));

const review = {
  id: "request",
  user_id: "2",
  name: "Miruna",
  type: "run",
  distance: 5120,
  date: "2026-03-08",
  published: 1,
  candidates: [
    { id: "a", distance: 5100, has_route: 0, likes_count: 2 },
    { id: "b", distance: 5000, has_route: 1, likes_count: 0 },
  ],
};
const props = {
  run: (fn) => fn(),
  token: "member",
  refresh: jest.fn(),
  reviews: { items: [review, { ...review, id: "next", user_id: "1", name: "Jean", candidates: [] }] },
};
beforeEach(() => jest.resetAllMocks());

test("choix explicite parmi les saisies, avertissement GPX et envoi de la seule cible", async () => {
  render(<ImportReviews {...props} member={{ id: 2 }} />);
  expect(screen.getByText(/Miruna · 8 mars/)).toBeVisible();
  expect(screen.queryByText("1 sur 2")).toBeNull();
  const update = screen.getByText("Mettre à jour la sélection");
  expect(update).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/Séance 2/));
  expect(screen.getByText(/tracé GPX manuel/)).toBeVisible();
  fireEvent.click(update);
  await screen.findByText("Séance mise à jour");
  expect(apiJson).toHaveBeenCalledWith(
    "POST",
    "/me/import-reviews/request",
    { action: "update", candidate: { id: "b", distance: 5000, has_route: 1 } },
    "member",
  );
  expect(props.refresh).toHaveBeenCalledTimes(1);
});

test.each([
  ["Créer une nouvelle séance", "create"],
  ["Ne pas importer", "ignore"],
])("choix sans écrasement · %s", async (label, action) => {
  render(<ImportReviews {...props} />);
  fireEvent.click(screen.getByLabelText(/Séance 2/));
  fireEvent.click(screen.getByLabelText("Activité suivante"));
  expect(screen.queryByText("Mettre à jour la sélection")).toBeNull();
  fireEvent.click(screen.getByText(label));
  await waitFor(() => expect(props.refresh).toHaveBeenCalledTimes(1));
  expect(apiJson).toHaveBeenCalledWith("POST", "/me/import-reviews/next", { action }, "member");
});

test("l’alerte disparaît à zéro et un conflit force une relecture", async () => {
  const view = render(<ReviewButton count={0} />);
  expect(screen.queryByRole("button")).toBeNull();
  view.rerender(<ReviewButton count={2} />);
  expect(screen.getByText("2 activités Strava à vérifier")).toBeVisible();
  view.rerender(<ImportReviews {...props} />);
  apiJson.mockRejectedValueOnce({ status: 409 });
  fireEvent.click(screen.getByText("Ne pas importer"));
  expect(await screen.findByText(/déjà été traitée/)).toBeVisible();
  expect(props.refresh).toHaveBeenCalledTimes(1);
});

test("un CSV conserve les activités concurrentes ensemble, y compris à la limite du lot", () => {
  const duplicate = { date: "2025-03-03", type: "run" };
  const others = Array.from({ length: 199 }, (_, i) => ({ date: String(i), type: "walk" }));
  const groups = [...importBatches([duplicate, ...others, duplicate])];
  expect(groups[0].batch.filter((r) => r === duplicate)).toHaveLength(2);
  expect(groups.flatMap((g) => g.batch)).toHaveLength(201);
  expect(
    [...importBatches(Array(201).fill(duplicate))].every((g) => g.requireReview && g.batch.length <= 200),
  ).toBe(true);
});
