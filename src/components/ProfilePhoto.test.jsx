import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { photoSource, ProfilePhoto } from "./ProfilePhoto";
import { API_BASE } from "../utils/api";
import { canChangeSession } from "../utils/appUtils";
import { DeleteSession, SessionForm } from "../sections/EditModal";
import { Ranking } from "../sections/GlobalDashboard";

const owner = { id: 1, name: "Alex", avatar: "data:image/jpeg;base64,abc", avatar_public: false };
const member = { id: "2", name: "Eli", avatar_version: "v1" };
const session = { id: "s", user_id: "2", type: "run", date: "2026-03-16", distance: 5000, synced: true };

test("une photo privée reste locale au titulaire, y compris dans le classement", () => {
  expect(photoSource(owner, null)).toBeNull();
  expect(photoSource({ ...owner, avatar_version: "private" }, member)).toBeNull();
  expect(photoSource({ id: "1" }, owner)).toBe(owner.avatar);
  expect(photoSource(member, owner)).toBe(API_BASE + "/users/2/avatar/v1");
  const { rerender } = render(
    <Ranking rows={[session]} users={[{ id: "1", name: "Alex" }, member]} user={owner} />,
  );
  expect(screen.getAllByRole("button", { name: /Agrandir la photo/ })).toHaveLength(2);
  rerender(<Ranking rows={[session]} users={[{ id: "1", name: "Alex" }, member]} />);
  expect(screen.queryByRole("button", { name: /Agrandir la photo de Alex/ })).toBeNull();
});
test("la photo s’ouvre et se ferme sans ouvrir la fiche située dessous", () => {
  const proto = window.HTMLDialogElement.prototype;
  const { showModal, close } = proto;
  proto.showModal = function () {
    this.open = true;
  };
  proto.close = function () {
    this.open = false;
  };
  try {
    const open = jest.fn();
    render(
      <div onClick={open}>
        <ProfilePhoto member={member} />
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Agrandir la photo de Eli" }));
    expect(screen.getByRole("dialog", { name: "Photo de Eli" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Fermer la photo" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(open).not.toHaveBeenCalled();
  } finally {
    proto.showModal = showModal;
    proto.close = close;
  }
});
test("les commandes des séances sont réservées au propriétaire ou au gestionnaire actif", () => {
  const admin = { ...owner, role: "admin", tracker_active: true, can_manage_sessions: true };
  expect(canChangeSession(member, session)).toBe(true);
  expect(canChangeSession(admin, session)).toBe(true);
  expect(canChangeSession({ ...admin, can_manage_sessions: false }, session)).toBe(false);
  expect(canChangeSession({ ...admin, role: "user" }, session)).toBe(false);
  expect(canChangeSession({ ...admin, tracker_active: false }, session)).toBe(false);
  expect(canChangeSession(admin, { ...session, from_archive: true })).toBe(false);
  expect(canChangeSession(owner, { ...session, synced: false })).toBe(false);
  expect(canChangeSession(null, session)).toBe(false);
});
test("la saisie met en évidence uniquement le nom de l’autre membre, en ajout et en modification", () => {
  const props = { target: member, run: (fn) => fn() };
  const { rerender } = render(<SessionForm {...props} owner={false} />);
  expect(screen.getByText("Eli")).toHaveClass("danger");
  rerender(<SessionForm {...props} session={session} owner={false} />);
  expect(screen.getByText("Eli")).toHaveClass("danger");
  rerender(<SessionForm {...props} owner />);
  expect(screen.getByText(/Eli ·/).querySelector(".danger")).toBeNull();
});

test("la fiche de modification d’un résumé Strava ne propose aucun GPX et la suppression est confirmée", () => {
  const remove = jest.fn(),
    cancel = jest.fn(),
    run = (fn) => fn();
  const { rerender } = render(<SessionForm session={session} target={member} run={run} />);
  expect(screen.getByText(/synchronisation peut rétablir/)).toBeInTheDocument();
  expect(screen.queryByText(/Ajouter un parcours/)).toBeNull();
  rerender(<DeleteSession session={session} target={member} run={run} remove={remove} cancel={cancel} />);
  fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Confirmer la suppression/ }));
  expect(remove).toHaveBeenCalledTimes(1);
});
