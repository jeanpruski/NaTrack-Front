import React from "react";
import { render, screen, within } from "@testing-library/react";
import { Filters } from "./AppHeader";
import { Ranking } from "./GlobalDashboard";
import { getPeriod } from "../utils/appUtils";
import { readRoute } from "../utils/routing";

test("les filtres commencent par Tout et l’année courante", () => {
  window.history.replaceState({}, "", "/");
  const route = readRoute();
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
