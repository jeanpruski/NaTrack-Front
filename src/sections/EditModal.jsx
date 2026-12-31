import React, { useEffect, useRef, useState } from "react";
import { Check, FileUp, Pencil, Trash2, X } from "lucide-react";
import { TeamRouteInput } from "../components/TeamRouteInput";
import { SportSwitch } from "../components/Sport";
import { dateKey, distanceLabel, duration, plural, speed, sports, secondsFromSpeed } from "../utils/appUtils";
import dayjs from "dayjs";
import { reducedMotion } from "../hooks/useMotion";
import { readActivities } from "../utils/parseCSV";

export function Modal({ title, onClose, children, className, onEdit, onDelete }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    const dialog = ref.current;
    if (className !== "route-dialog" || !dialog.animate) return;
    // Mesurer dès l’insertion des détails, avant la prochaine image.
    const content = dialog.querySelector(".dialog-content");
    let height = dialog.offsetHeight;
    let width = dialog.offsetWidth;
    let growth;
    const observer = new MutationObserver(changes => {
      // Les déplacements du curseur et le dessin GPS ne redimensionnent pas la fiche.
      if (changes.every(({ target }) => target.closest(".analysis-map, .track-profile"))) return;
      const from = growth?.playState === "running" ? dialog.offsetHeight : height;
      growth?.cancel();
      height = dialog.offsetHeight;
      const resized = width !== dialog.offsetWidth;
      width = dialog.offsetWidth;
      if (resized || height <= from + 2 || reducedMotion()) return;
      growth = dialog.animate(
        [{ height: from + "px" }, { height: height + "px" }],
        { duration: 360, easing: "cubic-bezier(.22,.7,.25,1)" },
      );
    });
    observer.observe(content, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      growth?.cancel();
    };
  }, [className]);
  function beginDrag(event) {
    if (busy || event.pointerType !== "touch" || !event.isPrimary ||
        event.target.closest("button, a, input") || !window.matchMedia("(max-width: 780px)").matches) return;
    drag.current = { id: event.pointerId, y: event.clientY, x: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moveDrag(event) {
    const origin = drag.current;
    if (event.pointerId !== origin?.id || reducedMotion()) return;
    ref.current.style.translate = "0 " + Math.max(0, (event.clientY - origin.y) * .65) + "px";
  }
  function endDrag(event) {
    const origin = drag.current;
    if (event.pointerId !== origin?.id) return;
    drag.current = null;
    ref.current.style.translate = "";
    const dy = event.clientY - origin.y;
    if (!busy && event.type === "pointerup" && dy > 80 && dy > Math.abs(event.clientX - origin.x) * 1.5) onClose();
  }
  const run = async (action) => {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e.message || "Opération impossible.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <dialog
      className={className}
      ref={ref}
      aria-labelledby="modal-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-content">
        <div className="panel-head" onPointerDown={beginDrag} onPointerMove={moveDrag}
          onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
          <h2 id="modal-heading">{title}</h2>
          {onEdit && onDelete && (
            <div className="activity-actions">
              <button type="button" className="text-btn" disabled={busy} onClick={onEdit} aria-label="Modifier la séance">
                <Pencil size={17} /> <span>Modifier</span>
              </button>
              <button type="button" className="text-btn danger" disabled={busy} onClick={onDelete} aria-label="Supprimer la séance">
                <Trash2 size={17} /> <span>Supprimer</span>
              </button>
            </div>
          )}
          <button className="icon-btn" disabled={busy} onClick={onClose} aria-label="Fermer">
            <X size={20} />
          </button>
        </div>
        <fieldset disabled={busy}>{children(run, busy)}</fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}

export function Login({ run, login }) {
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        run(() => login(data));
      }}
    >
      <label>
        Adresse e-mail
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Mot de passe
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <button className="btn primary">Se connecter</button>
    </form>
  );
}

function SyncWarning() {
  return (
    <p>
      Cette action concerne uniquement NaTrack. Une prochaine synchronisation peut rétablir les
      données de Strava ou réimporter une séance supprimée.
    </p>
  );
}

export function DeleteSession({ target, session, run, remove, cancel }) {
  return (
    <div className="form">
      <strong>{target.name} · {sports[session.type].label} · {dayjs(session.date).format("D MMMM YYYY")}</strong>
      <p>
        {session.type !== "strength" && <>{distanceLabel(session.distance)} · </>}
        {duration(session.duration_s)}
      </p>
      <p>Supprimer cette séance de NaTrack et la retirer du bilan et du classement ?</p>
      {session.synced && <SyncWarning />}
      <button type="button" className="btn" onClick={cancel}>Annuler</button>
      <button type="button" className="btn danger" onClick={() => run(remove)}>
        <Trash2 size={16} /> Confirmer la suppression
      </button>
    </div>
  );
}

export function SessionForm({ run, session, mode, target, owner = true, save, remove }) {
  const [type, setType] = useState(
    session?.type || [mode, target.preferred_sport].find((sport) => sports[sport]) || "run"
  );
  const [unit, setUnit] = useState(type === "swim" ? "m" : "km");
  const [distance, setDistance] = useState(
    session?.distance ? String(session.distance / (unit === "km" ? 1000 : 1)) : ""
  );
  const [confirm, setConfirm] = useState(false);
  const [points, setPoints] = useState();
  const [hours, setHours] = useState(session?.duration_s ? Math.floor(session.duration_s / 3600) : "");
  const [mins, setMins] = useState(session?.duration_s ? Math.floor(session.duration_s / 60) % 60 : "");
  const [secs, setSecs] = useState(session?.duration_s ? session.duration_s % 60 : "");
  const linked = session?.synced || !!session?.strava_activity_id;
  const strength = type === "strength";
  const meters = Number(distance.replace(",", ".")) * (unit === "km" ? 1000 : 1);
  const [inputSpeed, setInputSpeed] = useState("");
  const [useSpeed, setUseSpeed] = useState(false);
  const bySpeed = useSpeed && !strength;
  const kmh = Number(inputSpeed.replace(",", "."));
  const enteredTime = Number(hours) * 3600 + Number(mins) * 60 + Number(secs);
  const seconds = bySpeed && inputSpeed ? secondsFromSpeed(Math.round(meters), kmh) : enteredTime;
  const switchUnit = (next) => {
    if (meters > 0) setDistance(String(Math.round(meters) / (next === "km" ? 1000 : 1)));
    setUnit(next);
  };
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        const date = e.currentTarget.elements.date.value;
        run(async () => {
          if (strength && !(seconds > 0)) throw new Error("Indique la durée de ta séance de renforcement.");
          if (!strength && !(meters >= 1 && Number.isFinite(meters)))
            throw new Error("Indique une distance d’au moins un mètre.");
          await save({
            type,
            date,
            distance: strength
              ? 0
              : session && Math.abs(meters - session.distance) < 0.00001
                ? session.distance
                : Math.round(meters),
            duration_s: seconds || null,
            ...(!strength && points !== undefined ? { team_route: points, share_route: !!points } : {}),
          });
        });
      }}
    >
      <p>
        {owner ? target.name : <strong className="danger">{target.name}</strong>} ·{" "}
        {linked
          ? session.strava_activity_id && !Number(session.summary_public)
            ? "Séance Strava privée"
            : "Séance synchronisée · résumé public"
          : target.tracker_active === false
            ? "Séance privée"
            : "Séance publique"}
      </p>
      {linked && <SyncWarning />}
      <SportSwitch
        mode={type}
        all={false}
        onChange={(next) => {
          setType(next);
          if (next === "strength") {
            setUseSpeed(false);
            setPoints(undefined);
          }
          switchUnit(next === "swim" ? "m" : "km");
        }}
      />
      <label>
        Date
        <input type="date" name="date" required defaultValue={session?.date || dateKey()} />
      </label>
      {!strength && (
        <div className="field">
          Distance
          <div className="inline">
            <input
              aria-label="Distance"
              inputMode="decimal"
              placeholder={unit === "km" ? "5,2" : "1 000"}
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              required
              pattern="[0-9]+([.,][0-9]+)?"
            />
            <select aria-label="Unité" value={unit} onChange={(e) => switchUnit(e.target.value)}>
              <option>km</option>
              <option>m</option>
            </select>
          </div>
        </div>
      )}
      <div className="field">
        <div className="inline flex-wrap justify-between">
          {strength ? "Durée de la séance" : bySpeed ? "Vitesse (km/h)" : "Durée (facultative)"}
          {!strength && (
            <button type="button" className="text-btn" onClick={() => setUseSpeed(!bySpeed)}>
              {bySpeed ? "Saisir une durée" : "Saisir une vitesse"}
            </button>
          )}
        </div>
        {bySpeed ? (
          <input
            aria-label="Vitesse moyenne (km/h)"
            inputMode="decimal"
            placeholder="Ex. 10,5"
            value={inputSpeed}
            onChange={(e) => setInputSpeed(e.target.value)}
            pattern="[0-9]+([.,][0-9]+)?"
          />
        ) : (
          <div className="inline time-inputs">
            {[
              [hours, setHours, "Heures", "h"],
              [mins, setMins, "Minutes", "min"],
              [secs, setSecs, "Secondes", "s"],
            ].map(([value, setter, label, suffix], i) => (
              <label key={label}>
                <input
                  aria-label={label}
                  type="number"
                  min="0"
                  max={i ? 59 : 999}
                  step="1"
                  inputMode="numeric"
                  placeholder="00"
                  value={value}
                  onChange={(e) => setter(e.target.value)}
                />
                {suffix}
              </label>
            ))}
          </div>
        )}
      </div>
      {strength && <p>Compte la séance entière, temps de repos compris.</p>}
      {!strength && !seconds && (
        <p>Tu peux enregistrer la distance seule et compléter la séance plus tard.</p>
      )}
      {!strength && seconds > 0 && meters > 0 && (
        <p>
          {bySpeed ? (
            <>
              {inputSpeed ? "Durée calculée" : "Durée conservée"} · <b>{duration(seconds)}</b>
            </>
          ) : (
            <>
              Vitesse moyenne · <b>{speed(meters, seconds)}</b>
            </>
          )}
        </p>
      )}
      {!strength && !linked && target.tracker_active !== false && (
        <TeamRouteInput existing={!!Number(session?.has_route)} points={points} setPoints={setPoints} run={run} />
      )}
      {strength && !!Number(session?.has_route) && <p>Le passage en renforcement retirera le parcours partagé.</p>}
      <button className="btn primary">
        <Check size={18} />
        Enregistrer
      </button>
      {session &&
        (confirm ? (
          <div className="inline">
            <button type="button" className="btn danger" onClick={() => run(remove)}>
              Confirmer la suppression
            </button>
            <button type="button" className="btn" onClick={() => setConfirm(false)}>
              Annuler
            </button>
          </div>
        ) : (
          <button type="button" className="text-btn danger" onClick={() => setConfirm(true)}>
            <Trash2 size={16} />
            Supprimer cette séance
          </button>
        ))}
    </form>
  );
}

export const importReport = ({ created, updated, skipped, uncertain }) =>
  `${plural(created, "ajout")} · ${updated} mise${updated > 1 ? "s" : ""} à jour · ${skipped} ignorée${skipped > 1 ? "s" : ""}` +
  (uncertain ? ` · ${uncertain} à vérifier` : "");

export function ImportForm({ run, target, owner, canShare, published, onImport }) {
  const contents = useRef("");
  const [preview, setPreview] = useState(null);
  const [shareArchive, setShareArchive] = useState(false);
  const [linkManual, setLinkManual] = useState(false);
  const [progress, setProgress] = useState("");
  const valid = preview?.rows.length && (!preview.strava || owner);
  return (
    <div className="form">
      <p>
        Pour <strong>{target.name}</strong>, choisis{" "}
        {owner && (
          <>
            <b>activities.csv</b> de ton archive Strava ou{" "}
          </>
        )}
        un export NaTrack. Les activités Strava déjà liées gardent leur identifiant. En cas de doute, tu pourras choisir après l’import.
      </p>
      <input
        type="file"
        aria-label="Fichier CSV"
        accept=".csv,text/csv"
        onChange={(e) => {
          const file = e.target.files[0];
          setPreview(null);
          setLinkManual(false);
          setShareArchive(false);
          if (file)
            run(async () => {
              contents.current = await file.text();
              setPreview(readActivities(contents.current));
            });
        }}
      />
      {preview && (
        <>
          {preview.unit && (
            <label>
              Unité de la colonne Distance
              <select
                value={preview.unit}
                onChange={(e) => setPreview(readActivities(contents.current, e.target.value))}
              >
                <option value="km">km</option>
                <option value="m">m</option>
              </select>
            </label>
          )}
          <p>
            <b>{plural(preview.rows.length, "séance")}</b>
            {preview.ignored > 0 &&
              ` · ${plural(preview.ignored, "ligne")} hors format ou sport non pris en charge`}
          </p>
          {preview.strava && !owner ? (
            <p>Les données Strava s’importent uniquement sur son propre profil.</p>
          ) : (
            <>
              <div className="preview">
                {preview.rows.slice(0, 4).map((s, i) => (
                  <div key={i}>
                    {s.date} · {sports[s.type].label} ·{" "}
                    {s.type !== "strength" && <>{distanceLabel(s.distance)} · </>}
                    {duration(s.duration_s)}
                  </div>
                ))}
              </div>
              {canShare && preview.archive && (
                <label className="check">
                  <input type="checkbox" checked={shareArchive} onChange={(e) => {
                    setShareArchive(e.target.checked);
                    setLinkManual(false);
                  }} />
                  <span>
                    Partager les séances de ce fichier avec l’équipe et les inclure au classement.
                    Seuls les membres connectés verront la date, le sport, la distance et la durée.
                    Aucun titre ni tracé GPS ne sera partagé.
                  </span>
                </label>
              )}
              {preview.strava && !shareArchive && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={linkManual}
                    onChange={(e) => setLinkManual(e.target.checked)}
                  />
                  <span>
                    Associer automatiquement les saisies du même jour et du même sport si une seule distance
                    correspond (écart de 5 % maximum, limité à 1 km). Sans cette option, tu choisis pour
                    chaque rapprochement.{!published && " Les séances associées deviendront privées."}
                  </span>
                </label>
              )}
              <p>
                {shareArchive
                  ? "Le partage reste celui du fichier. Pour le mettre à jour, importe le nouveau fichier. Tu peux le retirer dans Mon compte."
                  : published
                    ? "Les résumés des séances importées seront visibles par tout le monde, sans les titres, les horaires ni les tracés."
                    : target.tracker_active === false
                      ? "Ces séances resteront privées."
                      : "Les séances avec identifiant Strava restent privées. Les saisies manuelles sont publiques."}
              </p>
            </>
          )}
          <button
            className="btn primary"
            disabled={!valid}
            onClick={() =>
              run(async () => {
                try {
                  await onImport(preview.rows, linkManual, shareArchive && preview.archive && canShare, setProgress);
                } finally {
                  setProgress("");
                }
              })
            }
          >
            <FileUp size={17} />
            {progress || "Confirmer l’import"}
          </button>
        </>
      )}
    </div>
  );
}
