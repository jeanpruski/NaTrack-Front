import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemberAccount, StravaInvite } from "./MemberAccount";
import { apiGet, apiJson } from "../utils/api";

jest.mock("../utils/api", () => ({ apiGet: jest.fn(), apiJson: jest.fn() }));

const member = { id: "two", name: "Miruna" };
const props = { member, token: "admin", run: (fn) => fn(), range: "2025" };
beforeEach(() => jest.resetAllMocks());

test("l’ouverture consulte uniquement le statut, puis vérifie, synchronise et complète le bon profil", async () => {
  const refresh = jest.fn();
  apiGet.mockResolvedValue({ connected: true });
  apiJson
    .mockResolvedValueOnce({ verified: true })
    .mockResolvedValueOnce({ created: 1, updated: 2, skipped: 3 })
    .mockResolvedValueOnce({ created: 0, updated: 1, skipped: 10, uncertain: 2 });
  render(<MemberAccount {...props} refresh={refresh} />);
  expect(await screen.findByText("Compte lié")).toBeVisible();
  expect(apiGet).toHaveBeenCalledWith("/users/two/strava/status", "admin", expect.any(AbortSignal));
  expect(apiJson).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Vérifier la liaison"));
  expect(await screen.findByText("Accès vérifié")).toBeVisible();
  expect(refresh).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Synchroniser les 30 jours"));
  expect(await screen.findByText(/30 jours · 1 ajout/)).toBeVisible();
  const year = screen.getByLabelText("Année à compléter");
  expect(year).toHaveValue(2025);
  fireEvent.change(year, { target: { value: "9999" } });
  expect(screen.getByRole("button", { name: "Compléter l’année" })).toBeDisabled();
  fireEvent.change(year, { target: { value: "2024" } });
  fireEvent.click(screen.getByRole("button", { name: "Compléter l’année" }));
  expect(await screen.findByText(/2024 · .*2 à vérifier/)).toBeVisible();
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(apiJson.mock.calls).toEqual([
    ["POST", "/users/two/strava/check", null, "admin"],
    ["POST", "/users/two/strava/sync", null, "admin"],
    ["POST", "/users/two/strava/recover", { year: 2024 }, "admin"],
  ]);
});

test("liaison absente ou révoquée, seul un lien vers le profil peut être copié", async () => {
  apiGet.mockResolvedValue({ connected: true });
  apiJson.mockRejectedValueOnce({ status: 409 });
  const first = render(<MemberAccount {...props} />);
  fireEvent.click(await screen.findByText("Vérifier la liaison"));
  expect(await screen.findByText("Autorisation à renouveler")).toBeVisible();
  expect(screen.queryByText("Autoriser sur Strava")).toBeNull();
  expect(screen.queryByText("Synchroniser les 30 jours")).toBeNull();
  first.unmount();
  apiGet.mockResolvedValue({ connected: false });
  render(<MemberAccount {...props} />);
  expect(await screen.findByText("Non lié")).toBeVisible();
  fireEvent.click(screen.getByText("Copier le lien de connexion"));
  await waitFor(() =>
    expect(screen.getByLabelText("Lien de connexion")).toHaveValue(
      window.location.origin + "/user/miruna?connexion=strava",
    ),
  );
  expect(screen.queryByText("Autoriser sur Strava")).toBeNull();
});

test("l’invitation attend la confirmation personnelle du bon membre", () => {
  const { rerender } = render(<StravaInvite member={member} />);
  expect(screen.getByText("Se connecter")).toBeVisible();
  rerender(<StravaInvite {...props} user={{ id: "one", name: "Jean", role: "admin" }} />);
  expect(screen.getByText("Changer de compte")).toBeVisible();
  expect(screen.queryByText("Autoriser sur Strava")).toBeNull();
  rerender(<StravaInvite {...props} token="member" user={member} />);
  expect(screen.getByText("Autoriser sur Strava")).toBeVisible();
  expect(apiGet).not.toHaveBeenCalled();
});
