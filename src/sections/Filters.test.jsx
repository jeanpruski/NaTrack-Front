import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { AppHeader, Filters } from "./AppHeader";
import { Ranking } from "./GlobalDashboard";
import { getPeriod } from "../utils/appUtils";
import { readRoute, routeForUser } from "../utils/routing";

test("le logo est le seul accès à l’accueil, avec ou sans connexion", () => {
  const navigate = jest.fn();
  const header = (path, user) => <AppHeader route={{ path }} navigate={navigate} user={user} />;
  const { rerender } = render(header("/activites"));
  const nav = within(screen.getByRole("navigation"));
  const logo = screen.getByRole("button", { name: "Accueil NaTrack" });
  expect(nav.getAllByRole("button").map((b) => b.textContent.trim())).toEqual(["Activités", "Classement"]);
  expect(logo).not.toHaveAttribute("aria-current");
  fireEvent.click(logo);
  expect(navigate).toHaveBeenCalledWith({ path: "/" });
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
    "Tout", "Terrestre", "Course", "Marche", "Natation", "Renforcement",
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
  render(<Filters route={route} years={["2026"]} period={getPeriod(route.range)} />);
  const buttons = within(screen.getByRole("group", { name: "Sport" })).getAllByRole("button");
  expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
    "Tout", "Terrestre", "Course", "Marche", "Natation",
  ]);
  expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
});
