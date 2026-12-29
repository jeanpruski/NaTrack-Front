import React, { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { ArrowUpRight, Pause, Play, RotateCcw, Info } from "lucide-react";
import { track } from "./geometry";
import { distanceLabel, duration, km, plural, sports } from "../utils/appUtils";
import { MapView } from "./MapView";
import { GeoMessage } from "./Places";
import { usePageState } from "../hooks/usePageState";

export function NewPaths({ gps, explore, onOpen, focus, visit }) {
  const [id, select] = usePageState("trip", focus);
  const routes = useMemo(
    () => gps.routes.filter((r) => explore.paths.has(String(r.id))),
    [gps.routes, explore.paths],
  );
  const row = routes.find((r) => String(r.id) === String(id)) || routes[0];
  if (!row) return <GeoMessage {...{ gps, explore }} />;
  return (
    <Trip key={row.id} {...{ row, routes, select, onOpen, visit }} info={explore.paths.get(String(row.id))} />
  );
}
function Trip({ row, routes, select, onOpen, info, visit }) {
  const { length, parts, fresh, first } = info;
  const [index, focus] = useState(null);
  const active = parts[index];
  const points = useMemo(() => track(row.points), [row]);
  const rows = useMemo(() => [row], [row]);
  const [playing, play] = useState(false);
  const [progress, seek] = useState(0);
  useEffect(() => {
    if (!playing) return;
    let request;
    let previous = performance.now();
    const frame = (now) => {
      const dt = Math.max(0, now - previous);
      previous = now;
      seek((value) => Math.min(1, value + dt / 15000));
      request = requestAnimationFrame(frame);
    };
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, [playing]);
  useEffect(() => {
    if (progress >= 1) play(false);
  }, [progress]);
  const percentage = Math.round((100 * fresh) / length);
  function reset() {
    play(false);
    seek(0);
    focus(null);
  }
  const markers = useMemo(
    () =>
      parts.map((p, i) => ({
        point: p.points[Math.floor(p.points.length / 2)],
        value: i + 1,
        label: distanceLabel(p.to - p.from),
        title: "Portion " + (i + 1),
        active: true,
        action: () => focus((last) => (last === i ? null : i)),
      })),
    [parts],
  );
  return (
    <section className="atlas-screen discovery">
      <aside>
        <div className="eyebrow">
          <i className="marks" />
          {sports[row.type].label}　/　{dayjs(row.date).format("D MMMM YYYY")}
        </div>
        <button className="trip-link" onClick={() => onOpen(row)}>
          <h2>
            {row.strava_name || sports[row.type].label} <ArrowUpRight size={19} />
          </h2>
        </button>
        <p>
          {distanceLabel(row.distance)} · {duration(row.duration_s)}
        </p>
        <select value={row.id} onChange={(e) => select(e.target.value)} aria-label="Choisir une sortie">
          {routes.map((r) => (
            <option key={r.id} value={r.id}>
              {dayjs(r.date).format("D MMM YYYY")} · {r.strava_name || sports[r.type].label} ·{" "}
              {distanceLabel(r.distance)}
            </option>
          ))}
        </select>
        <div className="path-value">
          <strong>Nouveaux chemins</strong>
          <div>
            {km(fresh)} <em>km</em>
          </div>
          <div className="path-meter">
            <i style={{ width: percentage + "%" }} />
          </div>
          <p>
            <b>{percentage} % inédits</b>
            <span>{distanceLabel(length - fresh)} connus</span>
          </p>
        </div>
        <div className="atlas-index">
          <b>{parts.length ? plural(parts.length, "nouvelle portion") : "Parcours déjà emprunté"}</b>
        </div>
        <div className="route-list">
          {parts.map((part, i) => (
            <button
              key={i}
              aria-pressed={i === index}
              onClick={() => {
                play(false);
                seek(part.from / length);
                focus(i === index ? null : i);
              }}
            >
              <b className="spot-num">{i + 1}</b>
              <span>
                <b>
                  Du km {km(part.from)} au km {km(part.to)}
                </b>
              </span>
              <b>{distanceLabel(part.to - part.from)}</b>
            </button>
          ))}
        </div>
        <div className="path-note">
          <Info size={15} />
          {first
            ? "Premier tracé disponible pour ce sport. Il sert de point de départ."
            : "Estimation sur la partie visible du tracé, comparée aux sorties GPS antérieures du même sport."}
        </div>
        <button className="action-lime" onClick={() => visit("mensuel", row.id)}>
          Bilan de {dayjs(row.date).format("MMMM")} <ArrowUpRight size={16} />
        </button>
      </aside>
      <div className="atlas-globe">
        <MapView
          rows={rows}
          mode="discover"
          portions={parts}
          zoomArea={active?.points}
          markers={markers}
          cursor={points.at(progress)}
        />
        <div className="path-key">
          <span>Nouveau</span>
          <span>Connu</span>
        </div>
        <div className="path-player">
          <button
            aria-label={playing ? "Pause" : "Rejouer le parcours"}
            onClick={() => {
              focus(null);
              if (progress >= 1) seek(0);
              play(!playing);
            }}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <b>{playing ? "Pause" : "Rejouer"}</b>
          <input
            aria-label="Position sur le parcours"
            type="range"
            min="0"
            max="1"
            step=".001"
            value={progress}
            onChange={(e) => {
              focus(null);
              play(false);
              seek(+e.target.value);
            }}
          />
          <span>
            {km(length * progress)} / {km(length)} km
          </span>
          <button aria-label="Revenir au départ" onClick={reset}>
            <RotateCcw size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}
