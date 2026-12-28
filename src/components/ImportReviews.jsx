import React, { useState } from "react";
import dayjs from "dayjs";
import { ArrowRight, Check, ChevronLeft, ChevronRight, CopyCheck, Heart, Plus } from "lucide-react";
import { apiJson } from "../utils/api";
import { sports, plural, distanceLabel } from "../utils/appUtils";
import { SportIcon } from "./Sport";
import "./import-reviews.css";

export function ReviewButton({ count, onClick }) {
  if (!count) return null;
  return (
    <button className="review-button" onClick={onClick}>
      <CopyCheck size={18} />
      {plural(count, "activité")} Strava à vérifier
      <ArrowRight size={17} />
    </button>
  );
}

function Choice({ item, submit }) {
  const [selected, setSelected] = useState(null);
  const target = item.candidates.find(
    (c) => c.id === selected?.id && c.distance === selected.distance && c.has_route === selected.has_route,
  );
  return (
    <>
      <div className="review-activity">
        <SportIcon type={item.type} size={27} />
        <div>
          <strong>
            {sports[item.type].label}
            {item.distance > 0 && " · " + distanceLabel(+item.distance)}
          </strong>
          <span>
            {item.name} · {dayjs(item.date).format("D MMMM YYYY")}
            {item.time && " · " + item.time}
          </span>
        </div>
      </div>
      {!!item.candidates.length ? (
        <>
          <fieldset className="review-options">
            <legend>Quelle saisie correspond à cette activité ?</legend>
            {item.candidates.map((candidate, i) => (
              <label key={candidate.id}>
                <input
                  type="radio"
                  name="manual-session"
                  checked={target?.id === candidate.id}
                  onChange={() => setSelected(candidate)}
                />
                <span>
                  Séance {i + 1}
                  {candidate.distance > 0 && " · " + distanceLabel(+candidate.distance)}
                  {!!candidate.has_route && " · GPX"}
                </span>
                {!!candidate.likes_count && (
                  <small>
                    <Heart size={13} aria-label="J’aime" />
                    {candidate.likes_count}
                  </small>
                )}
              </label>
            ))}
          </fieldset>
          <p>
            La mise à jour reprend les données Strava et garde les « J’aime » de la saisie.
            {!!target?.has_route && " Le tracé GPX manuel sera retiré."}
            {!Number(item.published) && " La séance liée sera privée."}
          </p>
          <button className="btn primary" disabled={!target} onClick={() => submit("update", target)}>
            <Check size={17} />
            Mettre à jour la sélection
          </button>
        </>
      ) : (
        <p>
          Aucune saisie manuelle disponible pour ce sport ce jour-là. Les séances déjà liées à Strava restent
          séparées.
        </p>
      )}
      {!!item.shared && (
        <p>Le partage du fichier avec l’équipe s’appliquera si tu importes cette activité.</p>
      )}
      <button className="btn" onClick={() => submit("create")}>
        <Plus size={17} />
        Créer une nouvelle séance
      </button>
      <button className="text-btn" onClick={() => submit("ignore")}>
        Ne pas importer
      </button>
      <p className="review-help">
        Si tu refuses, NaTrack ignorera aussi cette activité lors des prochaines synchronisations. Tu peux
        fermer pour décider plus tard.
      </p>
    </>
  );
}

export function ImportReviews({ reviews, token, run, refresh, member, report }) {
  const [position, setPosition] = useState(0);
  const [status, setStatus] = useState(report);
  const items = reviews.items.filter((r) => !member || String(r.user_id) === String(member.id));
  const index = Math.min(position, items.length - 1);
  const item = items[index];
  const submit = (action, candidate) =>
    run(async () => {
      try {
        await apiJson(
          "POST",
          "/me/import-reviews/" + encodeURIComponent(item.id),
          {
            action,
            ...(candidate && {
              candidate: {
                id: candidate.id,
                distance: Number(candidate.distance),
                has_route: Number(candidate.has_route),
              },
            }),
          },
          token,
        );
        setStatus(
          { create: "Nouvelle séance créée", update: "Séance mise à jour", ignore: "Activité ignorée" }[
            action
          ],
        );
        refresh();
      } catch (error) {
        if (error.status !== 409) throw error;
        setStatus("Cette activité a changé ou a déjà été traitée. Vérifie la liste actualisée.");
        refresh();
      }
    });
  return (
    <div className="form import-review">
      {status && <p role="status">{status}</p>}
      {reviews.loading ? (
        <p>Vérification des imports…</p>
      ) : reviews.failed ? (
        <>
          <p>Impossible de charger les demandes.</p>
          <button className="btn" onClick={refresh}>
            Réessayer
          </button>
        </>
      ) : item ? (
        <>
          {items.length > 1 && (
            <div className="review-counter">
              <button
                className="icon-btn"
                aria-label="Activité précédente"
                disabled={index === 0}
                onClick={() => setPosition(index - 1)}
              >
                <ChevronLeft size={17} />
              </button>
              {index + 1} sur {items.length}
              <button
                className="icon-btn"
                aria-label="Activité suivante"
                disabled={index === items.length - 1}
                onClick={() => setPosition(index + 1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          )}
          <Choice key={item.id} item={item} submit={submit} />
        </>
      ) : (
        <p>Aucune activité à vérifier de ton côté.</p>
      )}
    </div>
  );
}
