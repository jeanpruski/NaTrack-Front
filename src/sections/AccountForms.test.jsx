import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { apiGet, apiJson } from "../utils/api";
import { profilePath } from "../utils/routing";
import { profilePhoto } from "../utils/profilePhoto";
import { ProfileForm, PasswordForm, ShoeForm, shoeDistance } from "./AccountForms";

jest.mock("../utils/api", () => ({ apiGet: jest.fn(), apiJson: jest.fn() }));
jest.mock("../utils/profilePhoto", () => ({ profilePhoto: jest.fn() }));

const user = {
  id: "7",
  name: "Élise",
  email: "test@example.test",
  tracker_active: true,
  preferred_sport: "walk",
};
const props = { user, run: (fn) => fn(), onSaved: jest.fn(), token: "test" };
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

test("un changement de nom conserve le chemin et n’envoie ni le rôle ni l’adresse", async () => {
  const edited = { ...user, name: "Lisa", slug: "elise" };
  apiJson.mockResolvedValueOnce({ user: edited });
  render(<ProfileForm {...props} />);
  change("Nom affiché", " Lisa ");
  click("Enregistrer le profil");
  expect(await screen.findByRole("status")).toHaveTextContent("Profil enregistré");
  expect(apiJson).toHaveBeenCalledWith(
    "PUT",
    "/me/profile",
    { name: "Lisa", preferred_sport: "walk" },
    "test",
  );
  expect(profilePath(edited)).toBe(profilePath(user));
});

test("ajout de la photo sans texte de visibilité ni case de partage", async () => {
  profilePhoto.mockResolvedValueOnce("new");
  render(<ProfileForm {...props} />);
  expect(screen.queryByText(/visible par tous, même sans connexion/)).toBeNull();
  expect(screen.queryByRole("checkbox")).toBeNull();
  fireEvent.change(screen.getByLabelText("Photo de profil"), {
    target: { files: [new File(["fixture"], "photo.png")] },
  });
  await screen.findByText("Changer la photo");
  expect(screen.queryByRole("checkbox")).toBeNull();
  apiJson.mockResolvedValueOnce({ user: { ...user, avatar: "new", avatar_public: true } });
  click("Enregistrer le profil");
  expect(await screen.findByRole("status")).toHaveTextContent("Profil enregistré");
  expect(apiJson).toHaveBeenCalledWith(
    "PUT",
    "/me/profile",
    { name: user.name, preferred_sport: "walk", photo: "new" },
    "test",
  );
});

test("une photo publiée peut toujours être retirée", async () => {
  render(<ProfileForm {...props} user={{ ...user, avatar: "old", avatar_public: true }} />);
  click("Retirer");
  apiJson.mockResolvedValueOnce({ user: { ...user, avatar: null, avatar_public: false } });
  click("Enregistrer le profil");
  expect(await screen.findByRole("status")).toHaveTextContent("Profil enregistré");
  expect(apiJson).toHaveBeenCalledWith(
    "PUT",
    "/me/profile",
    expect.objectContaining({ photo: null }),
    "test",
  );
});

test("le compteur ajoute seulement les courses à compter du premier jour", async () => {
  const runs = [
    { type: "run", date: "2026-03-01", distance: 5800 },
    { type: "run", date: "2026-02-28", distance: 3000 },
    { type: "walk", date: "2026-03-02", distance: 8000 },
  ];
  expect(shoeDistance(runs, "2026-03-01", "1.235")).toBe(7035);
  apiGet.mockResolvedValueOnce(runs);
  render(
    <ShoeForm
      {...props}
      user={{ ...user, shoe_name: "Route", shoe_start_date: "2026-03-01", shoe_target_km: 600 }}
    />,
  );
  expect(await screen.findByText("5,80 km")).toBeInTheDocument();
  change(/Kilomètres déjà/, "1.235");
  expect(screen.getByText("7,04 km")).toBeInTheDocument();
  apiJson.mockResolvedValueOnce({ user: { ...user, shoe_name: "Route" } });
  click("Enregistrer la paire");
  expect(await screen.findByRole("status")).toHaveTextContent("Paire enregistrée");
  expect(apiJson).toHaveBeenCalledWith(
    "PUT",
    "/me/shoes",
    { shoe_name: "Route", shoe_initial_m: 1235, shoe_start_date: "2026-03-01", shoe_target_km: 600 },
    "test",
  );
});

test("la confirmation est vérifiée localement et le formulaire est vidé après rotation", async () => {
  render(<PasswordForm {...props} />);
  change("Mot de passe actuel", "ancien");
  change("Nouveau mot de passe", "nouveau-secret");
  change("Confirmer le mot de passe", "autre-secret");
  click("Modifier le mot de passe");
  expect(screen.getByRole("alert")).toHaveTextContent("ne correspondent pas");
  expect(apiJson).not.toHaveBeenCalled();
  change("Confirmer le mot de passe", "nouveau-secret");
  apiJson.mockRejectedValueOnce({ status: 403 });
  click("Modifier le mot de passe");
  expect(await screen.findByRole("alert")).toHaveTextContent("actuel est incorrect");
  apiJson.mockResolvedValueOnce({ token: "rotated" });
  click("Modifier le mot de passe");
  expect(await screen.findByRole("status")).toHaveTextContent("Mot de passe modifié");
  expect(props.onSaved).toHaveBeenCalledWith({ token: "rotated" });
  expect(screen.getByLabelText("Nouveau mot de passe")).toHaveValue("");
});

test.each([["all", "Tout"], ["land", "Terrestre"]])("le profil mémorise le filtre %s", async (value, label) => {
  const edited = { ...user, preferred_sport: value };
  apiJson.mockResolvedValueOnce({ user: edited });
  render(<ProfileForm {...props} user={edited} />);
  expect(screen.getByRole("combobox", { name: "Sport par défaut" })).toHaveDisplayValue(label);
  click("Enregistrer le profil");
  expect(await screen.findByRole("status")).toHaveTextContent("Profil enregistré");
  expect(apiJson).toHaveBeenCalledWith("PUT", "/me/profile", { name: user.name, preferred_sport: value }, "test");
});
