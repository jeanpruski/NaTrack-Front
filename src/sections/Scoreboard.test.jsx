import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { History } from "../components/History";
import { statsFor } from "../utils/appUtils";
import { Scoreboard } from "./Scoreboard";
import { Ranking, rankingFor } from "./GlobalDashboard";

const users = [
  { id: "1", name: "Jean" },
  { id: "2", name: "Camille" },
  { id: "3", name: "Miruna" },
];
const rows = [
  { id: "a", user_id: "1", date: "2026-03-08", type: "run", distance: 5000, duration_s: 1200 },
  { id: "b", user_id: "2", date: "2026-03-08", type: "walk", distance: 2000, duration_s: null },
  { id: "c", user_id: "3", date: "2026-03-06", type: "strength", distance: 0, duration_s: 3600 },
];
const props = {
  mode: "all",
  period: { label: "2026" },
  rows,
  stats: statsFor(rows),
  ranked: rankingFor(users, rows),
};
test("le journal garde les distances sans durée et le temps de renforcement", () => {
  render(<Scoreboard {...props} path="/activites" />);
  expect(screen.getByRole("heading")).toHaveTextContent("Activités");
  expect(screen.getByText("Distance cumulée").parentElement).toHaveTextContent("7,00 km");
  expect(screen.getByText("Durée cumulée").parentElement).toHaveTextContent("1 h 20");
  expect(screen.getByText("Séances").parentElement).toHaveTextContent("3");
});
test("le bandeau du classement réserve toute sa largeur au podium", () => {
  const ranked = [...users, { id: "4", name: "Camille D." }].map((member, i) => ({
    ...member, rank: i + 1, distance: 5000 - i * 1000,
  }));
  const { container } = render(<Scoreboard {...props} path="/classement" ranked={ranked} />);
  expect(screen.getByRole("heading", { name: /Classement.*Tous les sports.*2026/ })).toHaveClass("sr-only");
  expect(container.querySelector(".score-title")).toBeNull();
  expect(screen.getAllByRole("button")).toHaveLength(3);
  expect(screen.queryByText("Camille D.")).not.toBeInTheDocument();
});

test("le podium présente les membres classés et ouvre leur profil, y compris par durée", () => {
  const onProfile = jest.fn();
  const { rerender } = render(<Scoreboard {...props} path="/classement" onProfile={onProfile} />);
  expect(screen.getAllByRole("button")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: /Camille/ }));
  expect(onProfile).toHaveBeenCalledWith(expect.objectContaining({ id: "2" }));
  rerender(
    <Scoreboard
      {...props}
      path="/classement"
      mode="strength"
      byTime
      ranked={rankingFor(users, rows.slice(2), true)}
    />,
  );
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.getByRole("button")).toHaveTextContent("Miruna1 h 00");
});
test("le journal regroupe les séances du jour après recherche, avec les détails et les likes", () => {
  const onRoute = jest.fn(),
    onLike = jest.fn();
  const { container } = render(
    <History rows={rows} users={users} onLike={onLike} onRoute={onRoute} likes={[]} pending={new Set()} />,
  );
  expect(container.querySelectorAll(".journal-date")).toHaveLength(2);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Camille" } });
  expect(container.querySelectorAll(".journal-date")).toHaveLength(1);
  const only = within(container.querySelector(".log-row:not(.labels)"));
  fireEvent.click(only.getByRole("button", { name: /Détails/ }));
  fireEvent.click(only.getByRole("button", { name: "Encourager" }));
  expect(onRoute).toHaveBeenCalledWith(rows[1]);
  expect(onLike).toHaveBeenCalledWith("b");
});

test("les distances nulles deviennent des tirets uniquement sur le classement détaillé", () => {
  window.history.replaceState({}, "");
  const { container, rerender } = render(<Ranking {...props} />);
  expect(container.querySelector(".rank-split")).toHaveTextContent("Course 5,00 km");
  expect(container.querySelector(".rank-split")).toHaveTextContent("Marche -");
  expect(container.querySelector(".rank:last-child .rank-km")).toHaveTextContent(/^-$/);
  rerender(<Ranking {...props} onMore={jest.fn()} />);
  expect(container.querySelector(".rank:last-child .rank-km")).toHaveTextContent("0,00 km");
});
