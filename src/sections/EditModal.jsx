import React, { useEffect, useRef, useState } from "react";
import { Check, Download, FileUp, LogOut, RefreshCw, Trash2, UserRound, X } from "lucide-react";
import { TeamRouteInput } from "../components/TeamRouteInput";
import { SportSwitch } from "../components/Sport";
import { dateKey, distanceLabel, duration, plural, speed, sports, secondsFromSpeed } from "../utils/appUtils";
import { apiGet, apiJson } from "../utils/api";
import { readActivities } from "../utils/parseCSV";

export function Modal({ title, onClose, children, className }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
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
        <div className="panel-head">
          <h2 id="modal-heading">{title}</h2>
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

export function SessionForm({ run, session, mode, target, save, remove }) {
  const [type, setType] = useState(
    session?.type || (sports[mode] ? mode : target.preferred_sport || "run")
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
        {target.name} ·{" "}
        {session?.strava_activity_id
          ? Number(session.summary_public) ? "Séance synchronisée · résumé public" : "Séance Strava privée"
          : target.tracker_active === false
            ? "Séance privée"
            : "Séance publique"}
      </p>
      {session?.strava_activity_id && (
        <p>
          La prochaine synchronisation de cette séance reprendra les données de Strava. Pour une correction
          durable, modifie-la dans Strava.
        </p>
      )}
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
      {!strength && !session?.strava_activity_id && target.tracker_active !== false && (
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

export function Account({ user, permissions, profile, logout, run, token, refresh, onVisibility, openImport, exportAll, reviews, onReview }) {
  const [status, setStatus] = useState(null);
  const [withdrawn, setWithdrawn] = useState(null);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [logs, setLogs] = useState([]);
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    apiGet("/strava/status", token, ctrl.signal)
      .then(setStatus)
      .catch(() => {
        if (!ctrl.signal.aborted) setStatus({ failed: true });
      });
    return () => ctrl.abort();
  }, [token]);
  useEffect(() => {
    if (!status?.connected) return;
    const ctrl = new AbortController();
    apiGet("/strava/logs?limit=5", token, ctrl.signal)
      .then(setLogs)
      .catch(() => {});
    return () => ctrl.abort();
  }, [status, token]);
  const recover = () =>
    run(async () => {
      setMessage("");
      const result = await apiJson("POST", "/strava/recover", { year: Number(year) }, token);
      const report = year + " · " + importReport(result);
      setMessage(report);
      if (result.uncertain) onReview?.(report);
      setStatus({ connected: true });
      refresh();
    });
  const sync = () =>
    run(async () => {
      setMessage("");
      const result = await apiJson("POST", "/strava/sync", null, token);
      setMessage(importReport(result));
      if (result.uncertain) onReview?.(importReport(result));
      setStatus({ connected: true });
      refresh();
    });
  return (
    <div className="form">
      {reviews}
      <button className="btn" onClick={profile}>
        <UserRound size={17} />
        Voir mon profil · {user.name}
      </button>
      {permissions}
      <div className="inline csv-actions">
        <button className="btn" onClick={openImport}>
          <FileUp size={16} />
          Importer
        </button>
        <button className="btn" onClick={() => run(exportAll)}>
          <Download size={16} />
          Tout exporter
        </button>
      </div>
      {user.tracker_active && (
        <label className="check">
          <input type="checkbox" checked={!!user.publish_synced_stats}
            onChange={(e) => {
              const published = e.target.checked;
              run(() => onVisibility(published));
            }} />
          <span>
            <strong>Rendre publiques mes séances synchronisées</strong><br />
            Même sans connexion, chacun verra mon prénom, la date, le sport, la distance et la durée
            de mes séances passées et à venir, y compris celles marquées « Moi uniquement » sur Strava.
            Les titres et horaires restent privés. Seules les personnes que tu autorises séparément peuvent voir tes tracés Strava.
          </span>
        </label>
      )}
      <details>
        <summary>Partage de mes fichiers avec l’équipe</summary>
        <p>Le partage par fichier est indépendant. Si tu désactives les résumés publics, les fichiers déjà partagés restent visibles par les membres connectés jusqu’à leur retrait.</p>
        <button className="text-btn danger" onClick={() => {
          if (window.confirm("Retirer de l’équipe tous les relevés partagés par fichier ?"))
            run(async () => {
              const result = await apiJson("DELETE", "/me/team-imports", null, token);
              setWithdrawn(result.withdrawn);
              refresh();
            });
        }}>Retirer mes partages de fichiers</button>
        {withdrawn != null && <p role="status">{withdrawn ? "Partages retirés." : "Aucun fichier partagé."}</p>}
      </details>
      <div className="strava">
        <h3>
          <img src="/strava/strava-icon.svg" alt="" />
          Strava {status?.connected && "· connecté"}
        </h3>
        <p>
          NaTrack enregistre automatiquement tes séances et les mises à jour signalées par Strava.
          Tu peux consulter ton historique même sans relancer la synchronisation.
          Le Pilates, la musculation et les séances « Entraînement » sont classés en renforcement.
        </p>
        {!status ? (
          <p>Vérification…</p>
        ) : status.failed ? (
          <p>Statut Strava indisponible.</p>
        ) : status.connected ? (
          <>
            <button className="btn" onClick={sync}>
              <RefreshCw size={16} />
              Synchroniser les 30 derniers jours
            </button>
            <details className="recover-year">
              <summary>Compléter une année depuis Strava</summary>
              <p>Ajoute les séances absentes et complète les durées inconnues. Les saisies manuelles
                du même sport et du même jour sont rapprochées par distance. En cas de doute, tu choisis.</p>
              <div className="inline">
                <input type="number" aria-label="Année à compléter" step="1" min="1000"
                  max={new Date().getFullYear()} value={year} onChange={(e) => setYear(e.target.value)} />
                <button className="btn" onClick={recover}
                  disabled={!/^[1-9]\d{3}$/.test(year) || Number(year) > new Date().getFullYear()}>
                  Compléter l’année
                </button>
              </div>
            </details>
            {message && <p role="status">{message}</p>}
            {!!logs.length && (
              <details>
                <summary>Derniers imports</summary>
                {logs.map((s) => (
                  <div className="preview" key={s.id}>
                    {s.date} · {sports[s.type]?.label} ·{" "}
                    {s.type !== "strength" && <>{distanceLabel(+s.distance)} · </>}
                    {duration(s.duration_s)}
                  </div>
                ))}
              </details>
            )}
            <button
              className="text-btn danger"
              onClick={() => {
                if (window.confirm("Déconnecter Strava et arrêter les prochains imports ?"))
                  run(async () => {
                    await apiJson("POST", "/strava/disconnect", null, token);
                    setStatus({ connected: false });
                    setMessage("");
                  });
              }}
            >
              Déconnecter Strava
            </button>
          </>
        ) : (
          <>
            <button
              className="btn strava-btn"
              onClick={() =>
                run(async () => {
                  const result = await apiGet("/strava/connect", token);
                  window.location.assign(result.url);
                })
              }
            >
              Connecter Strava
            </button>
            <details>
              <summary>La redirection a échoué ?</summary>
              <input
                aria-label="Adresse de retour de Strava"
                type="url"
                value={url}
                placeholder="Colle l’adresse de retour ici"
                onChange={(e) => setUrl(e.target.value)}
              />
              <button
                className="btn"
                disabled={!url}
                onClick={() =>
                  run(async () => {
                    const params = new URL(url).searchParams;
                    await apiJson(
                      "POST",
                      "/strava/exchange",
                      { code: params.get("code"), state: params.get("state") },
                      token
                    );
                    setStatus({ connected: true });
                  })
                }
              >
                Finaliser la connexion
              </button>
            </details>
          </>
        )}
      </div>
      <button className="text-btn" onClick={logout}>
        <LogOut size={16} />
        Se déconnecter
      </button>
    </div>
  );
}
