import React, { useEffect, useRef } from "react";
import { Clock, MapPinned } from "lucide-react";
import "./route-access.css";

export function RouteRequest({ access, member }) {
  if (!member || !access?.available(member.id) || access.allowed(member.id)) return null;
  const waiting = !!access.find(member.id);
  return (
    <div className="gps-request">
      {waiting ? (
        <span role="status">
          <Clock size={15} /> Demande GPS envoyée
        </span>
      ) : (
        <button
          type="button"
          className="text-btn"
          disabled={access.busy}
          onClick={() => access.act("request", member.id)}
          title={"Demander à " + member.name + " l’accès à ses tracés passés et futurs"}
        >
          <MapPinned size={16} /> Demander ses tracés
        </button>
      )}
      {access.error && <small role="alert">{access.error}</small>}
    </div>
  );
}

export function RoutePermissions({ access, users }) {
  const panel = useRef(null);
  useEffect(() => {
    if (access.count > 0) panel.current.open = true;
  }, [access.count]);
  const name = (id) => users.find((m) => m.id === id)?.name;
  const action = (label, verb, item, primary = false) => (
    <button
      className={primary ? "btn primary" : "text-btn"}
      type="button"
      disabled={access.busy}
      onClick={() => access.act(verb, item.id)}
    >
      {label}
    </button>
  );
  return (
    <details className="gps-permissions" ref={panel}>
      <summary>Partage des tracés GPS {access.count > 0 && <b>{access.count}</b>}</summary>
      <p>Pour voir les tracés de quelqu’un, ouvre son profil et sélectionne « Demander ses tracés ».</p>
      {access.failed && (
        <p role="alert">
          Partages indisponibles.{" "}
          <button className="text-btn" onClick={access.retry}>
            Réessayer
          </button>
        </p>
      )}
      {access.error && <p role="alert">{access.error}</p>}
      {access.incoming.length > 0 && (
        <>
          <h4>Mes tracés Strava</h4>
          <p>
            Chaque personne autorisée verra le tracé de mes séances synchronisées passées et futures dont le
            résumé est public sur NaTrack, sauf celles marquées « Moi uniquement » sur Strava.
          </p>
          <p>
            <strong>Le départ et l’arrivée peuvent être visibles</strong> même si je les masque sur Strava. Je
            peux retirer cet accès à tout moment ici.
          </p>
          {access.incoming.map((item) => {
            const person = name(item.viewer_id);
            const accepted = !!Number(item.accepted);
            return (
              <div key={item.id} className="permission-row">
                <strong>{person || "Membre indisponible"}</strong>
                <small>
                  {!Number(item.enabled)
                    ? "En pause"
                    : accepted
                      ? "Accès autorisé"
                      : "Demande à voir mes tracés"}
                </small>
                <div className="inline">
                  {!accepted && person && !!Number(item.enabled) && action("Autoriser", "accept", item, true)}
                  {action(accepted ? "Retirer l’accès" : "Refuser", "withdraw", item)}
                </div>
              </div>
            );
          })}
        </>
      )}
      {access.outgoing.length > 0 && (
        <>
          <h4>Mes demandes</h4>
          {access.outgoing.map((item) => (
            <div key={item.id} className="permission-row">
              <strong>{name(item.owner_id) || "Membre indisponible"}</strong>
              <small>
                {!Number(item.enabled) ? "En pause" : Number(item.accepted) ? "Accès autorisé" : "En attente"}
              </small>
              {action(Number(item.accepted) ? "Renoncer à l’accès" : "Annuler la demande", "cancel", item)}
            </div>
          ))}
        </>
      )}
    </details>
  );
}
