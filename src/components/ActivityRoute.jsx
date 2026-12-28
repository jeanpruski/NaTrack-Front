import "./ActivityRoute.css";
import React, { useEffect, useState } from "react";
import dayjs from "dayjs";
import { ChevronRight, ExternalLink, MapPinOff, Pencil, RefreshCw } from "lucide-react";
import { apiGet, apiJson } from "../utils/api";
import { distanceLabel, duration, number, speed, sports } from "../utils/appUtils";
import { SportIcon } from "./Sport";
import { routePoints } from "../utils/routePoints";

export function DayActivities({ rows, onSelect }) {
  return (
    <div className="day-choices">
      {rows.map((row) => (
        <button key={row.id} onClick={() => onSelect(row)}>
          <span className={`sport-icon ${row.type}`}><SportIcon type={row.type} /></span>
          <span>
            <strong>{row.strava_name || sports[row.type].label}</strong>
            <small>
              {[row.start_datetime?.slice(11, 16), row.distance > 0 && distanceLabel(row.distance),
                row.duration_s && duration(row.duration_s)].filter(Boolean).join(" · ")}
            </small>
          </span>
          <ChevronRight size={17} />
        </button>
      ))}
    </div>
  );
}

export function ActivityRoute({ session, token, member, run, onSynced, onEdit, onProfile }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const strength = session.type === "strength";
  const linked = !!session.strava_activity_id;
  const path = `/me/sessions/${encodeURIComponent(session.id)}`;
  const shared = !!Number(session.has_route);
  const url = linked ? path + "/route" : shared ? `/sessions/${encodeURIComponent(session.id)}/team-route` : "";
  useEffect(() => {
    if (!url || !token || strength) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await apiGet(url, token, controller.signal);
        const points = linked ? routePoints(response.polyline) : response.points;
        const MapView = points?.length ? (await import("./RouteMap")).default : null;
        if (!controller.signal.aborted) setResult({ ...response, points, MapView });
      } catch (error) {
        if (!controller.signal.aborted)
          setResult({
            error: error instanceof TypeError || error.name === "ChunkLoadError"
              ? "Chargement impossible. Vérifie ta connexion."
              : error.message,
          });
      }
    }
    load();
    return () => controller.abort();
  }, [url, token, attempt, linked, strength]);

  const { points, MapView, error } = result || {};
  const name = result?.name || session.strava_name;
  const sport = sports[session.type].label;
  const seconds = session.duration_s || result?.duration_s;
  const split = session.type === "swim" ? 100 : 1000;
  const pace = session.distance && seconds ? Math.round((seconds * split) / session.distance) : null;
  const noMap = session.from_archive ? "Fichier partagé avec l’équipe, sans tracé GPS."
    : session.synced && !linked ? "Le parcours GPS est réservé au propriétaire de la séance."
    : !url ? "Aucun parcours GPS joint à cette séance."
    : !token ? "Connecte-toi à l’équipe pour voir le parcours partagé."
    : error || "Aucun tracé GPS disponible pour cette séance.";
  return (
    <div className="activity-route">
      <div className="route-heading inline">
        <span className={`sport-icon ${session.type}`}>
          <SportIcon type={session.type} size={23} />
        </span>
        <div>
          <h3>{name || sport}</h3>
          <small>
            {[member?.name || session.user_name, name && sport, dayjs(session.date).format("D MMMM YYYY"),
              session.start_datetime?.slice(11, 16)].filter(Boolean).join(" · ")}
          </small>
        </div>
      </div>
      {strength ? null : url && token && !result ? (
        <div className="empty" role="status">
          <RefreshCw className="spin" size={18} /> Chargement du tracé…
        </div>
      ) : MapView ? (
        <MapView points={points} />
      ) : (
        <div className="route-empty" role="status">
          <MapPinOff size={23} />
          {noMap}
          {error && (
            <button className="text-btn" onClick={() => { setResult(null); setAttempt(attempt + 1); }}>
              Réessayer
            </button>
          )}
        </div>
      )}
      <dl className={strength ? "route-metrics duration-only" : "route-metrics"}>
        {!strength && <div><dt>Distance</dt><dd>{distanceLabel(session.distance)}</dd></div>}
        <div><dt>Durée</dt><dd>{duration(seconds)}</dd></div>
        {!strength && <div><dt>Vitesse moy.</dt><dd>{speed(session.distance, seconds)}</dd></div>}
      </dl>
      {!strength && (pace || result?.elevation_m != null) && (
        <div className="route-extras">
          {!!pace && <span>Allure <b>{Math.floor(pace / 60)}′{String(pace % 60).padStart(2, "0")}″ / {split === 100 ? "100 m" : "km"}</b></span>}
          {result?.elevation_m != null && <span>Dénivelé positif <b>{number(result.elevation_m, 0)} m</b></span>}
        </div>
      )}
      {linked && (
        <div className="route-footer inline">
          <a className="strava-link" href={`https://www.strava.com/activities/${session.strava_activity_id}`}
            target="_blank" rel="noreferrer">
            <img src="/strava/strava-icon.svg" alt="" /> Voir sur Strava <ExternalLink size={13} />
          </a>
          <button className="text-btn"
            onClick={() => run(async () => onSynced(await apiJson("POST", path + "/sync", null, token)))}>
            <RefreshCw size={15} /> Actualiser la séance
          </button>
        </div>
      )}
      {(onProfile || onEdit) && (
        <div className="route-footer inline">
          {onProfile && <button className="text-btn" onClick={onProfile}>Profil de {member.name} <ChevronRight size={15} /></button>}
          {onEdit && <button className="btn" onClick={onEdit}><Pencil size={15} /> Modifier la séance</button>}
        </div>
      )}
    </div>
  );
}
