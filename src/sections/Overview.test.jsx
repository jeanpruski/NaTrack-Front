import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { VolumeChart, chartData } from "./Overview";
import { getPeriod } from "../utils/appUtils";

const rows = [
  { id: 1, date: "2026-02-01", type: "strength", duration_s: 900 },
  { id: 2, date: "2026-01-31", type: "walk", distance: 3000, duration_s: null },
  { id: 3, date: "2026-01-30", type: "run", distance: 5000, duration_s: 1500 },
];
const period = getPeriod("2026");

test("la semaine commence le lundi et cumule les sports à cheval sur deux mois", () => {
  const week = chartData(rows, period, "week").find((bin) => bin.key === "2026-01-26");
  expect(week).toMatchObject({ run: 5, walk: 3, strength: 0 });
});

test("distance, durée et séances empilées, sans les sports à zéro", () => {
  const onMonth = jest.fn();
  const { container } = render(<VolumeChart rows={rows} period={period} onMonth={onMonth} />);
  const january = screen.getByRole("button", { name: /janvier 2026.*8 km/ });
  expect(january.querySelectorAll("em")).toHaveLength(2);
  fireEvent.click(january);
  expect(onMonth).toHaveBeenCalledWith(2);
  fireEvent.click(screen.getByText("Semaine"));
  fireEvent.click(screen.getByText("Durée"));
  const week = screen.getByRole("button", { name: /26 janvier.*40 min/ });
  fireEvent.focus(week);
  const tip = within(container.querySelector(".chart-tip"));
  expect(tip.getByText("Renforcement")).toBeVisible();
  expect(tip.queryByText("Marche")).toBeNull();
  fireEvent.click(screen.getByText("Séances"));
  expect(screen.getByRole("button", { name: /26 janvier.*3 séances/ }).querySelectorAll("em")).toHaveLength(
    3,
  );
});

test.each(["run", "walk", "swim", "bike", "strength"])(
  "le meilleur volume suit la mesure et la période en %s",
  (mode) => {
    const sessions = [
      { id: 1, date: "2026-02-02", type: mode, distance: 3000, duration_s: 1800 },
      { id: 2, date: "2026-01-31", type: mode, distance: 5000, duration_s: 1200 },
    ];
    const { container } = render(
      <VolumeChart rows={sessions} period={period} byTime={mode === "strength"} mode={mode} />,
    );
    const best = () => screen.getByRole("status");
    if (mode !== "strength") {
      expect(best()).toHaveTextContent(/Meilleur mois.*janvier 2026.*5 km/);
      fireEvent.click(screen.getByText("Durée"));
    }
    expect(best()).toHaveTextContent(/février 2026.*30 min/);
    fireEvent.click(screen.getByText("Semaine"));
    expect(best()).toHaveTextContent(/Meilleure semaine.*2 – 8 févr. 2026.*30 min/);
    fireEvent.click(screen.getByText("Séances"));
    expect(best()).toHaveTextContent(/1 séance.*ex æquo/);
    expect(container.querySelectorAll(".chart-winner")).toHaveLength(2);
  },
);

test("aucun trophée sur un filtre groupé ou une mesure vide", () => {
  const props = { rows: [rows[1]], period };
  const { rerender } = render(<VolumeChart {...props} mode="all" />);
  expect(screen.queryByRole("status")).toBeNull();
  rerender(<VolumeChart {...props} mode="land" />);
  expect(screen.queryByRole("status")).toBeNull();
  rerender(<VolumeChart {...props} mode="walk" />);
  fireEvent.click(screen.getByText("Durée"));
  expect(screen.queryByRole("status")).toBeNull();
});

test("la moyenne inclut les mois vides et suit la mesure sans conserver la sélection", () => {
  const { container } = render(<VolumeChart rows={rows} period={period} />);
  const average = () => container.querySelector(".chart-average");
  expect(average()).toHaveTextContent("Moyenne par mois0,67 km");
  fireEvent.mouseEnter(screen.getByRole("button", { name: /janvier 2026.*8 km/ }));
  expect(container.querySelectorAll('[data-highlight="true"]')).toHaveLength(1);
  fireEvent.click(screen.getByText("Durée"));
  expect(average()).toHaveTextContent("3 min 20 s");
  expect(container.querySelector(".chart-tip")).toBeNull();
  fireEvent.click(screen.getByText("Séances"));
  expect(average()).toHaveTextContent("0,25 séance");
});

describe("moyennes depuis le début de la période", () => {
  const january = getPeriod("2027");
  const run = { id: 8, date: "2027-01-02", type: "run", distance: 15010, duration_s: 4500 };

  beforeEach(() => {
    jest.useFakeTimers("modern");
    jest.setSystemTime(new Date(2027, 0, 2, 12));
  });
  afterEach(() => jest.useRealTimers());

  test.each(["Mois", "Semaine"])("%s en janvier, première semaine à cheval sur deux années", unit => {
    const { container } = render(<VolumeChart rows={[run]} period={january} />);
    fireEvent.click(screen.getByText(unit));
    const average = () => container.querySelector(".chart-average b").textContent;
    expect(average()).toBe("15,01 km");
    expect(container.querySelector(".average-line").style.bottom).toBe("100%");
    expect(container.querySelectorAll(".report-bars button")).toHaveLength(unit === "Mois" ? 12 : 53);
    fireEvent.click(screen.getByText("Durée"));
    expect(average()).toBe("1 h 15 min");
    fireEvent.click(screen.getByText("Séances"));
    expect(average()).toBe("1 séance");
  });

  test("compte les mois déjà passés sans séance et exclut une saisie future du mois courant", () => {
    jest.setSystemTime(new Date(2027, 2, 3, 12));
    const later = { ...run, id: 9, date: "2027-03-20" };
    const { container } = render(<VolumeChart rows={[later, run]} period={january} />);
    expect(container.querySelector(".chart-average b")).toHaveTextContent("5 km");
    fireEvent.click(screen.getByText("Séances"));
    expect(container.querySelector(".chart-average b")).toHaveTextContent("0,33 séance");
  });
});
