import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LikeInbox } from "./LikeInbox";
import { apiGet } from "../utils/api";

jest.mock("../utils/api", () => ({ apiGet: jest.fn() }));
test("les lectures restent propres au membre et une notification ouvre sa séance", async () => {
  const item = { id: "like-1", session_id: "s1", name: "Alex", date: "2026-03-08", age_s: 125, type: "walk" };
  apiGet.mockResolvedValue([item]);
  const onOpen = jest.fn();
  const inbox = (id) => (
    <LikeInbox key={id} user={{ id }} token={"token-" + id} revision={1} onOpen={onOpen} />
  );
  const { rerender } = render(inbox(1));
  fireEvent.click(await screen.findByRole("button", { name: /1 non lues/ }));
  expect(apiGet).toHaveBeenCalledWith("/me/like-notifications", "token-1", expect.any(AbortSignal));
  fireEvent.click(await screen.findByText("Alex"));
  expect(onOpen).toHaveBeenCalledWith(item);
  await waitFor(() => expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument());
  rerender(inbox(2));
  expect(await screen.findByRole("button", { name: /1 non lues/ })).toBeInTheDocument();
  rerender(inbox(1));
  expect(await screen.findByRole("button", { name: "Notifications" })).toBeInTheDocument();
});
