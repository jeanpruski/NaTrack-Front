import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { AppHeader, Filters } from "./AppHeader";
import { Ranking } from "./GlobalDashboard";
import { getPeriod } from "../utils/appUtils";
import { explorerModes, profileModes, readRoute, routeForUser } from "../utils/routing";

test("le logo est le seul accès à l’accueil, avec ou sans connexion", () => {
  const navigate = jest.fn();
  const header = (path, user) => <AppHeader route={{ path }} navigate={navigate} user={user} />;
  const { rerender } = render(header("/activites"));
  const nav = within(screen.getByRole("navigation"));
  const logo = screen.getByRole("button", { name: "Accueil NaTrack" });
  expect(nav.getAllByRole("button").map((b) => b.textContent.trim())).toEqual(["Activités", "Classement"]);
  expect(logo).not.toHaveAttribute("aria-current");
  fireEvent.click(logo);
  expect(navigate).toHaveBeenCalledWith({ path: "/", mode: null });
  rerender(header("/", { id: "1", name: "Jean" }));
  expect(logo).toHaveAttribute("aria-current", "page");
  expect(nav.getAllByRole("button").map((b) => b.textContent.trim())).toEqual([
    "Activités",
    "Classement",
    "Mon bilan",
  ]);
});

test("la photo et la roue dentée ouvrent le même compte, sans agrandissement dans le bandeau", () => {
  const onAccount = jest.fn();
  const user = { id: "1", name: "Jean", avatar: "portrait.jpg" };
  render(<AppHeader route={{ path: "/" }} user={user} onAccount={onAccount} gpsCount={2} />);
  const button = screen.getByRole("button", { name: "Mon compte" });
  expect(button).toHaveAccessibleDescription("2 demandes GPS en attente");
  expect(screen.queryByRole("button", { name: /Agrandir/ })).toBeNull();
  const photo = button.querySelector("img");
  expect(photo).toHaveAttribute("src", user.avatar);
  fireEvent.click(photo);
  fireEvent.click(button.querySelector("svg"));
  expect(onAccount).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.error(photo);
  expect(button).toHaveTextContent("J");
  fireEvent.click(button);
  expect(onAccount).toHaveBeenCalledTimes(3);
});

test("les filtres commencent par Tout et l’année courante", () => {
  window.history.replaceState({}, "", "/");
  const route = routeForUser(readRoute());
  render(<Filters route={route} years={[route.range]} period={getPeriod(route.range)} />);
  const buttons = within(screen.getByRole("group", { name: "Sport" })).getAllByRole("button");
  expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
    "Tout", "Terrestre", "Course", "Marche", "Natation", "Vélo", "Renforcement",
  ]);
  expect(buttons.filter((b) => b.getAttribute("aria-pressed") === "true")).toEqual([buttons[0]]);
  expect(screen.getByRole("combobox", { name: "Période" })).toHaveValue(String(new Date().getFullYear()));
});

test.each([true, false])("seul le podium affiche un rang, version courte %s", (short) => {
  const users = ["A", "B", "C", "D", "E"].map((id) => ({ id, name: id }));
  const rows = users.slice(0, 4).map(({ id }, i) => ({ user_id: id, type: "run", distance: 5000 - i * 500 }));
  const { container } = render(<Ranking rows={rows} users={users} onMore={short ? () => {} : null} mode="all" />);
  const places = [...container.querySelectorAll(".place")];
  expect(places.map((place) => place.querySelector("img").getAttribute("src"))).toEqual([
    "/na-first.png", "/na-second.png", "/na-third.png", "/na-null.png", "/na-null.png",
  ]);
  for (const place of places.slice(3)) {
    expect(place).toHaveTextContent(/^$/);
    expect(place.querySelector("img")).toHaveAttribute("alt", "");
  }
});

test.each(["carte", "chemins", "villes", "lieu"])("Explorer sans renforcement dans %s", (view) => {
  const user = { preferred_sport: "strength" };
  const selection = { path: "/user/jean", view, range: "2026" };
  const route = routeForUser(selection, user);
  expect(route.mode).toBe("all");
  expect(routeForUser({ ...selection, mode: "strength" }).mode).toBe("all");
  expect(routeForUser({ ...selection, mode: "walk" }, user).mode).toBe("walk");
  expect(routeForUser({ ...selection, view: "calendrier" }, user).mode).toBe("strength");
  const period = getPeriod(route.range);
  const routes = ["run", "walk", "swim"].map((type) => ({ type, date: "2026-03-01" }));
  render(<Filters route={route} years={["2026"]} period={period} modes={explorerModes(routes, period)} />);
  const buttons = within(screen.getByRole("group", { name: "Sport" })).getAllByRole("button");
  expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
    "Tout", "Terrestre", "Course", "Marche", "Natation",
  ]);
  expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
});

test("Explorer limite les sports aux tracés de la période avant le filtre de sport", () => {
  const routes = [
    { type: "run", date: "2026-02-28" },
    { type: "walk", date: "2026-03-01" },
    { type: "swim", date: "2025-12-31" },
    { type: "strength", date: "2026-01-01" },
  ];
  expect(explorerModes(routes, getPeriod("2026"))).toEqual(["all", "land", "run", "walk"]);
  expect(explorerModes(routes, getPeriod("2026-02"))).toEqual(["run"]);
  expect(explorerModes(routes, getPeriod("2025"))).toEqual(["swim"]);
  expect(explorerModes(routes, getPeriod("2024"))).toEqual([]);
  expect(explorerModes(routes, getPeriod("all"))).toEqual(["all", "land", "run", "walk", "swim"]);
  expect(explorerModes(routes.filter((r) => r.type !== "walk"), getPeriod("all"))).toEqual(["all", "run", "swim"]);
});

test("une période sans tracé garde uniquement le sélecteur de période", () => {
  render(<Filters route={{ mode: "all", range: "2026" }} years={["2026"]} period={getPeriod("2026")} modes={[]} />);
  expect(screen.queryByRole("group", { name: "Sport" })).toBeNull();
  expect(screen.getByRole("combobox", { name: "Période" })).toBeVisible();
});

test("le profil ne propose que les sports pratiqués, même sans GPS ou sans durée", () => {
  const sessions = [
    { type: "walk", date: "2025-12-31" },
    { type: "strength", date: "2026-01-01" },
    { type: "run", date: "2026-01-02" },
    { type: "bike", date: "2026-02-01" },
    { type: "run", date: "2026-01-15" },
  ];
  expect(profileModes(sessions, getPeriod("2026"))).toEqual(["all", "run", "bike", "strength"]);
  expect(profileModes(sessions, getPeriod("2026-02"))).toEqual(["bike"]);
  expect(profileModes(sessions, getPeriod("2025"))).toEqual(["walk"]);
  expect(profileModes(sessions, getPeriod("all"))).toEqual(["all", "land", "run", "walk", "bike", "strength"]);
  expect(profileModes(sessions, getPeriod("2024"))).toEqual([]);
});
