import React from "react";
import { render, fireEvent, screen } from "@testing-library/react";
import { TravelCalendar } from "./Explorer";
import { byDaySequence, sports } from "../utils/appUtils";

const rows = ["strength", "run", "swim", "bike", "walk"].map((type, id) => ({
  type, id, date: "2026-03-08", distance: id * 1000, duration_s: 1200,
}));
const period = { from: "2026-03-01", to: "2026-03-31" };

test.each([2, 3, 4, 5])("le calendrier regroupe %i séances sans perdre de parcours au clic", count => {
  const events = rows.slice(0, count).map((row, i) => ({ ...row, recent_order: count - i }));
  const onDay = jest.fn();
  const results = new Map([["1", { points: [[45, 4], [46, 5]] }]]);
  render(<TravelCalendar rows={[...events].reverse()} period={period} gps={{ results }} onDay={onDay} />);
  const day = screen.getByRole("button", { name: /8 mars 2026 · .*séances · Renforcement/ });
  expect(day.querySelectorAll(".day-mosaic .cell-sport svg")).toHaveLength(Math.min(4, count));
  const labels = day.querySelectorAll(".day-mosaic .cell-sport > svg + small");
  expect(Array.from(labels, label => label.textContent)).toEqual(
    ["20 min", "1,00 km", "2,00 km", "3,00 km"].slice(0, count),
  );
  expect(day.querySelector(".day-mosaic > svg")).toBeNull();
  expect(day.querySelectorAll(".thumb")).toHaveLength(1);
  expect(day).not.toHaveTextContent("+");
  if (count > 4) expect(day).toHaveTextContent("×5");
  fireEvent.click(day);
  expect(onDay).toHaveBeenCalledWith(events);
});

test.each(rows)("couleur de l’aperçu sans GPS pour $type", row => {
  const { container } = render(<TravelCalendar rows={[row]} period={period} gps={{ results: new Map() }} />);
  expect(container.querySelector(".sport-cover")).toBeVisible();
  expect(container.querySelector(".day-preview").style.getPropertyValue("--sport")).toBe(sports[row.type].color);
});

test("sans rang, trie par heure de départ ou de saisie et garde les imports sans heure à la fin", () => {
  const events = [
    { id: 1 },
    { id: 2, created_at: "2026-03-08 16:00:00" },
    { id: 3, start_datetime: "2026-03-08 08:15:00" },
  ];
  expect(events.sort(byDaySequence).map(row => row.id)).toEqual([3, 2, 1]);
});
