import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { apiGet } from "../utils/api";
import { LikeButton } from "./LikeButton";

jest.mock("../utils/api", () => ({ apiGet: jest.fn() }));
const props = { sessionId: "s1", count: 2, token: "test", liked: false, mine: false };

test("le survol de sa propre séance montre les prénoms sans autoriser un auto-like", async () => {
  const onLike = jest.fn();
  apiGet.mockResolvedValue({ names: ["Alex", "Lou"] });
  render(<LikeButton {...props} mine onLike={onLike} />);
  const heart = screen.getByRole("button");
  expect(apiGet).not.toHaveBeenCalled();
  fireEvent.pointerEnter(heart);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Aimé par Alex et Lou");
  expect(apiGet).toHaveBeenCalledWith("/sessions/s1/likes", "test", expect.any(AbortSignal));
  expect(heart).toHaveAccessibleDescription("Aimé par Alex et Lou");
  fireEvent.click(heart);
  expect(onLike).not.toHaveBeenCalled();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("la liste suit le compteur et se referme à la sortie du pointeur", async () => {
  const onLike = jest.fn();
  apiGet.mockResolvedValueOnce({ names: ["Alex"] }).mockResolvedValueOnce({ names: ["Alex", "Lou"] });
  const { rerender } = render(<LikeButton {...props} count={1} onLike={onLike} />);
  const heart = screen.getByRole("button");
  fireEvent.pointerEnter(heart);
  expect(await screen.findByText("Aimé par Alex")).toBeInTheDocument();
  fireEvent.click(heart);
  expect(onLike).toHaveBeenCalledWith("s1");
  rerender(<LikeButton {...props} pending onLike={onLike} />);
  fireEvent.click(heart);
  expect(onLike).toHaveBeenCalledTimes(1);
  rerender(<LikeButton {...props} liked onLike={onLike} />);
  expect(await screen.findByText("Aimé par Alex et Lou")).toBeInTheDocument();
  fireEvent.pointerLeave(heart);
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("une sortie avant la réponse annule la lecture des prénoms", async () => {
  apiGet.mockImplementation(() => new Promise(() => {}));
  render(<LikeButton {...props} />);
  const heart = screen.getByRole("button");
  fireEvent.pointerEnter(heart);
  await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(1));
  const signal = apiGet.mock.calls[0][2];
  fireEvent.pointerLeave(heart);
  expect(signal.aborted).toBe(true);
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("un visiteur ou une séance sans like ne déclenche aucune requête de prénoms", () => {
  const onLike = jest.fn();
  const { rerender } = render(<LikeButton {...props} token="" onLike={onLike} />);
  const heart = screen.getByRole("button");
  fireEvent.pointerEnter(heart);
  expect(heart).not.toHaveAttribute("aria-describedby");
  fireEvent.click(heart);
  expect(onLike).toHaveBeenCalledWith("s1");
  rerender(<LikeButton {...props} count={0} />);
  fireEvent.pointerEnter(heart);
  expect(heart).not.toHaveAttribute("aria-describedby");
  expect(apiGet).not.toHaveBeenCalled();
});
