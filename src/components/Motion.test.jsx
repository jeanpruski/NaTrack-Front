import React from "react";
import { render, screen } from "@testing-library/react";
import { KmTotal, LoadingBlocks, MotionReady } from "./Motion";

test("la valeur finale reste lisible sans animations ni observateur", () => {
  const { rerender } = render(<LoadingBlocks />);
  expect(screen.getByRole("status")).toHaveTextContent("Chargement des séances");
  const total = meters => <MotionReady.Provider value><KmTotal meters={meters} /></MotionReady.Provider>;
  rerender(total(12340));
  expect(screen.getByText("12,34")).toBeVisible();
  rerender(total(0));
  expect(screen.getByText("0,00")).toBeVisible();
});
