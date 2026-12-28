import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { apiGet, apiJson } from "../utils/api";
import { useRouteAccess } from "../hooks/useRouteAccess";
import { RoutePermissions, RouteRequest } from "./RouteAccess";

jest.mock("../utils/api", () => ({ apiGet: jest.fn(), apiJson: jest.fn() }));
const users = [
  { id: "1", name: "Jean", tracker_active: true },
  { id: "2", name: "Camille", tracker_active: true },
];
const link = { id: "q", owner_id: "2", viewer_id: "1", accepted: 0, enabled: 1 };

function Example({ user, revision = 0 }) {
  const access = useRouteAccess(user, user?.id, revision);
  return (
    <>
      <RouteRequest member={users[1]} access={access} />
      <RoutePermissions users={users} access={access} />
      {access.allowed("2") && <span>Carte accessible</span>}
    </>
  );
}

beforeEach(() => jest.clearAllMocks());

test("une demande ne donne aucun accès avant l’accord et la révocation retire la carte", async () => {
  const current = { available: ["2"], links: [] };
  apiGet.mockImplementation(async () => ({ ...current }));
  apiJson.mockImplementation(async () => {
    current.links = [link];
  });
  const { rerender } = render(<Example user={users[0]} />);
  fireEvent.click(await screen.findByText("Demander ses tracés", { selector: "button" }));
  expect(await screen.findByText("Demande GPS envoyée")).toBeInTheDocument();
  expect(apiJson).toHaveBeenCalledWith("POST", "/users/2/route-request", { action: "request" }, "1");
  expect(screen.queryByText("Carte accessible")).toBeNull();
  current.links = [{ ...link, accepted: 1 }];
  rerender(<Example user={users[0]} revision={1} />);
  expect(await screen.findByText("Carte accessible")).toBeInTheDocument();
  current.links = [];
  rerender(<Example user={users[0]} revision={2} />);
  await waitFor(() => expect(screen.queryByText("Carte accessible")).toBeNull());
});

test("le propriétaire est averti, peut autoriser et retirer l’accès depuis son compte", async () => {
  let links = [link];
  apiGet.mockImplementation(async () => ({ available: [], links }));
  apiJson.mockImplementation(async (_method, _url, { action }) => {
    links = action === "accept" ? [{ ...link, accepted: 1 }] : [];
  });
  const { container } = render(<Example user={users[1]} />);
  const button = await screen.findByRole("button", { name: "Autoriser" });
  expect(container.querySelector("details").open).toBe(true);
  expect(screen.getByText(/Le départ et l’arrivée/)).toBeVisible();
  expect(screen.getByText(/passées et futures/)).toBeVisible();
  fireEvent.click(button);
  expect(apiJson).toHaveBeenCalledWith("POST", "/me/route-access/q", { action: "accept" }, "2");
  fireEvent.click(await screen.findByRole("button", { name: "Retirer l’accès" }));
  expect(apiJson).toHaveBeenCalledWith("POST", "/me/route-access/q", { action: "withdraw" }, "2");
  await waitFor(() => expect(screen.queryByText("Retirer l’accès")).toBeNull());
});

test("sans connexion ou avec un compte désactivé, aucune demande réseau", () => {
  const { rerender } = render(<Example />);
  rerender(<Example user={{ ...users[0], tracker_active: false }} />);
  expect(apiGet).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Demander ses tracés" })).toBeNull();
});
