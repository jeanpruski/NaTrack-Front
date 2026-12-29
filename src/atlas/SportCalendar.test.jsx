import React from "react";
import { render, fireEvent, screen } from "@testing-library/react";
import { SportCalendar } from "./SportCalendar";

const items = ["swim", "run", "run", "strength"].map((type, id) => ({ id, type, date: "2024-02-29" }));

test.each([true, false])("les séances du même jour sont regroupées et accessibles, annuel %s", (annual) => {
  const onDay = jest.fn();
  const { container } = render(
    <SportCalendar items={items} label={annual ? "2024" : "2024-02"} annual={annual} onDay={onDay} />
  );
  expect(container.querySelectorAll(".sport-day")).toHaveLength(annual ? 366 : 29);
  expect(container.querySelectorAll(".sport-day:enabled")).toHaveLength(1);
  const day = screen.getByTitle(/jeudi 29 février 2024 · 4 séances · Course, Natation, Renforcement/);
  fireEvent.click(day);
  expect(onDay).toHaveBeenCalledWith(items);
  if (annual) expect(screen.getByText("1 jour actif")).toBeVisible();
  else expect(day).toHaveTextContent("29");
});

test("une année commençant un dimanche garde son décalage et son dernier jour", () => {
  const { container } = render(<SportCalendar items={[]} label="2023" annual />);
  const days = container.querySelector(".year-days");
  expect(days.querySelectorAll("button")).toHaveLength(365);
  expect(days.children[6]).toHaveAttribute("title", expect.stringContaining("dimanche 1 janvier"));
  expect(days.lastChild).toHaveAttribute("title", expect.stringContaining("31 décembre"));
  expect(days.lastChild).toBeDisabled();
});
