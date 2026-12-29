import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { History } from "../components/History";
import { Ranking } from "./GlobalDashboard";
import { DistanceGoals } from "./Dashboard";
import { statsFor } from "../utils/appUtils";
import { WeeklyRhythm, weeklyRhythm } from "./WeeklyRhythm";

const users = [{ id: "1", name: "Alex" }, { id: "2", name: "Alex" }];
const user = { id: 1, name: "Alex" };
const rows = [
  { id: "a", user_id: "1", date: "2025-01-05", type: "run", distance: 5000 },
  { id: "b", user_id: "2", date: "2025-01-06", type: "walk", distance: 2000, duration_s: 1200 },
];
const props = { rows, users, user, likes: [], pending: new Set(), mode: "all" };

test("les lignes du membre connecté sont distinguées par identifiant, même en cas d’homonymie", () => {
  const { container, rerender } = render(<>
    <History {...props} onMore={() => {}} />
    <Ranking {...props} />
  </>);
  expect(container.querySelectorAll(".log-row[data-self]")).toHaveLength(1);
  expect(container.querySelector(".log-row[data-self]")).toHaveTextContent("Course");
  expect(container.querySelectorAll(".rank[data-self]")).toHaveLength(1);
  expect(container.querySelector(".rank[data-self]")).toHaveTextContent("5,00 km");
  expect(container.querySelector(".log-row[data-self] .feed-member")).toHaveTextContent(/^Alex$/);
  expect(container.querySelector(".rank[data-self] .member strong")).toHaveTextContent(/^Alex$/);
  rerender(<>
    <History {...props} user={null} />
    <Ranking {...props} user={null} />
  </>);
  expect(container.querySelector("[data-self]")).toBeNull();
  expect(screen.queryByText("Toi")).toBeNull();
});

test("l’historique personnel se déplie, garde son état au filtrage et ouvre une séance", () => {
  const onRoute = jest.fn();
  const { container, rerender } = render(
    <History {...props} rows={[rows[0]]} listKey="all" profile={user} onRoute={onRoute} />
  );
  const history = container.querySelector("details");
  expect(history.open).toBe(false);
  expect(history.querySelector("summary")).toHaveTextContent("1 séance");
  fireEvent.click(history.querySelector("summary"));
  expect(history.open).toBe(true);
  expect(history.querySelector("[data-self]")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Détails/ }));
  expect(onRoute).toHaveBeenCalledWith(rows[0]);
  rerender(<History {...props} rows={[]} listKey="swim" profile={user} onRoute={onRoute} />);
  expect(history.open).toBe(true);
  expect(history).toHaveTextContent("Aucune activité");
});

test("chaque profil démarre replié pour les autres membres et les visiteurs", () => {
  const view = (profile, viewer) => (
    <History {...props} user={viewer} profile={profile} rows={rows.filter(r => r.user_id === profile.id)} />
  );
  const { container, rerender } = render(view(users[1], user));
  const history = () => container.querySelector("details.personal-history");
  expect(history().open).toBe(false);
  fireEvent.click(history().querySelector("summary"));
  expect(history().open).toBe(true);
  rerender(view(users[0], null));
  expect(history().open).toBe(false);
  expect(history().querySelector("summary")).toHaveTextContent("1 séance");
  rerender(<History {...props} />);
  expect(history()).toBeNull();
  expect(screen.getByText("Fil des activités")).toBeVisible();
  expect(screen.getByRole("searchbox")).toBeVisible();
});

test("le bilan conserve les objectifs sans les statistiques de la période", () => {
  const runs = [
    { ...rows[0], date: "2026-12-10" },
    { ...rows[0], id: "c", date: "2026-11-08", distance: 8000 },
  ];
  render(<DistanceGoals total={statsFor(runs).total} profile={user} />);
  expect(screen.queryByText("Statistiques de la période")).toBeNull();
  expect(screen.queryByText("Distance moyenne")).toBeNull();
  expect(screen.getAllByRole("progressbar", { hidden: true })[0]).toHaveAttribute("value", "13000");
  expect(screen.getByText("Objectifs de distance")).toBeInTheDocument();
  expect(screen.queryByText("Records de la période")).toBeNull();
  expect(screen.queryByText(/meilleure semaine|série la plus longue/i)).toBeNull();
  expect(screen.queryByText(/(nov|déc).*2026/i)).toBeNull();
});

test("le rythme compte les semaines vides et partielles, les doublés et les séances sans durée", () => {
  const period = { from: "2025-01-01", to: "2025-12-31" };
  const sessions = [
    { date: "2025-01-20", type: "strength", duration_s: 1800, distance: 0 },
    ...rows,
    { date: "2025-01-06", type: "swim", distance: 1000 },
    { date: "2025-01-24", type: "run", distance: 9000 },
    { date: "2024-12-31", type: "run", distance: 10000 },
  ];
  expect(weeklyRhythm(sessions, period, "2025-01-22")).toEqual({
    start: "2025-01-01", end: "2025-01-22", weeks: 4, activeWeeks: 3, longest: 2,
    frequency: 1, weeklyMeters: 2000, weeklySeconds: 750, days: [3, 0, 0, 0, 0, 0, 1],
  });
  expect(weeklyRhythm([], period)).toBeNull();
  expect(weeklyRhythm([...rows].reverse(), {}, "2025-01-06")).toMatchObject({
    start: "2025-01-05", weeks: 2, activeWeeks: 2, longest: 2,
  });
});

test("une période révolue est bornée et le renforcement est présenté en durée", () => {
  const period = { from: "2024-12-30", to: "2025-01-12" };
  const strength = [{ date: "2025-01-03", type: "strength", duration_s: 3600, distance: 0 }];
  render(<WeeklyRhythm rows={strength} period={period} byTime />);
  expect(screen.getByText("Durée par semaine")).toBeInTheDocument();
  expect(screen.getByText("30 min")).toBeInTheDocument();
  expect(screen.getByText("Vendredi, 1 séance")).toBeInTheDocument();
  expect(screen.queryByText("Distance par semaine")).toBeNull();
});
