import React, { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronRight,
  ExternalLink,
  MapPinOff,
  RefreshCw,
  X,
} from "lucide-react";
import { ProfilePhoto } from "../components/ProfilePhoto";
import { RouteRequest } from "../components/RouteAccess";
import { apiGet, apiJson } from "../utils/api";
import { sessionEfforts } from "../utils/runningRecords";
import { routePoints } from "../utils/routePoints";
import { distanceLabel, duration, km, number, speed, sports } from "../utils/appUtils";
import { LoadingBlocks } from "../components/Motion";
import { MapView } from "./MapView";
import { compareSplits, paceLabel, sameRoute, seriesFor, signed, track } from "./geometry";

function useDetail(session, token, analysis, shared = false) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({});
  const id = encodeURIComponent(session?.id);
  const linked = !!session?.strava_activity_id;
  const url =
    !token || !session || session.type === "strength"
      ? ""
      : linked
        ? "/me/sessions/" + id + "/route" + (analysis ? "?analysis=1" : "")
        : shared
          ? "/users/" +
            encodeURIComponent(session.user_id) +
            "/route-previews?year=" +
            session.date.slice(0, 4) +
            "&session=" +
            id
          : Number(session.has_route)
            ? "/sessions/" + id + "/team-route"
            : "";
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    apiGet(url, token, controller.signal)
      .then((result) => {
        const data = shared ? result.find((row) => String(row.id) === String(session?.id)) || {} : result;
        if (!controller.signal.aborted)
          setState({
            url,
            token,
            attempt,
            ...data,
            points: linked || shared ? routePoints(data.polyline) : data.points,
          });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setState({ url, token, attempt, error: e.message });
      });
    return () => controller.abort();
  }, [url, token, attempt, linked, shared, session?.id]);
  const ready = url && state.url === url && state.token === token && state.attempt === attempt;
  return { ...(ready ? state : {}), loading: !!url && !ready, retry: () => setAttempt((a) => a + 1) };
}

function ProfilePlot({ series, index, setIndex, swim }) {
  const [measure, setMeasure] = useState("pace");
  const pace = series.some((p) => p.pace != null);
  const altitude = series.some((p) => p.z != null);
  const key = measure === "pace" && pace ? "pace" : altitude ? "z" : "pace";
  const sample = series[index];
  const end = series.at(-1).d;
  const values = series.map((p) => p[key]).filter((n) => n != null);
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const y = (v) => (hi === lo ? 100 : 12 + (176 * (key === "pace" ? v - lo : hi - v)) / (hi - lo));
  const x = (d) => (1000 * d) / end;
  const coords = series
    .filter((p) => p[key] != null)
    .map((p) => x(p.d) + "," + y(p[key]))
    .join(" ");
  const choose = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const d = (end * (e.clientX - rect.left)) / rect.width;
    let i = series.findIndex((p) => p.d >= d);
    if (i === -1) i = series.length - 1;
    if (i > 0 && d - series[i - 1].d < series[i].d - d) i--;
    setIndex(i);
  };
  return (
    <section className="track-profile">
      <div className="panel-head">
        <h2>Au fil des kilomètres</h2>
        {pace && altitude && (
          <div className="volume-metric">
            <button aria-pressed={key === "pace"} onClick={() => setMeasure("pace")}>
              Allure
            </button>
            <button aria-pressed={key === "z"} onClick={() => setMeasure("z")}>
              Altitude
            </button>
          </div>
        )}
        <div className="readout">
          <b>{km(sample.d)} km</b>
          {sample.pace != null && (
            <b>
              {paceLabel(sample.pace)} / {swim ? "100 m" : "km"}
            </b>
          )}
          {sample.z != null && <b>{number(sample.z, 0)} m</b>}
        </div>
      </div>
      <div className="plot-line" onPointerMove={choose} onPointerDown={choose}>
        {[0, 0.5, 1].map((f) => {
          const v = key === "pace" ? lo + (hi - lo) * f : hi - (hi - lo) * f;
          return (
            <div key={f} className="gridline" style={{ top: 6 + 88 * f + "%" }}>
              <span>{key === "pace" ? paceLabel(v) : number(v, 0) + " m"}</span>
            </div>
          );
        })}
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="trace-line">
              <stop stopColor="#0d83ff" />
              <stop offset=".5" stopColor="#00cba6" />
              <stop offset="1" stopColor="#89d100" />
            </linearGradient>
            <linearGradient id="trace-fill" x2="0" y2="1">
              <stop stopColor="#00daab" stopOpacity=".4" />
              <stop offset="1" stopColor="#00ccac" stopOpacity=".03" />
            </linearGradient>
          </defs>
          <polygon points={"0,200 " + coords + " 1000,200"} fill="url(#trace-fill)" />
          <polyline
            points={coords}
            stroke="url(#trace-line)"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
            fill="none"
          />
        </svg>
        <div className="line-cursor" style={{ left: x(sample.d) / 10 + "%" }}>
          {sample[key] != null && <i style={{ top: y(sample[key]) / 2 + "%" }} />}
        </div>
        <input
          type="range"
          min="0"
          max={series.length - 1}
          aria-label="Position sur le parcours"
          aria-valuetext={distanceLabel(Math.round(sample.d))}
          value={index}
          onChange={(e) => setIndex(+e.target.value)}
        />
        <div className="trend-ticks">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i}>{number((i * end) / 5000, 2)} km</span>
          ))}
        </div>
      </div>
    </section>
  );
}

const when = (row) => dayjs(row.date).format("D MMM YYYY");
function Comparison({ current, other, detail, token, rows, onBack }) {
  const previous = useDetail(other, token, false);
  const splits = useMemo(
    () => compareSplits(detail.splits || [], previous.splits || []),
    [detail.splits, previous.splits],
  );
  const [index, setIndex] = useState(null);
  const best = splits.reduce((i, lap, j) => (lap.gain > splits[i].gain ? j : i), 0);
  const selected = splits[index ?? best];
  const gap = (previous.duration_s || other.duration_s) - (detail.duration_s || current.duration_s);
  const min = Math.min(0, ...splits.map((s) => s.total)),
    max = Math.max(0, ...splits.map((s) => s.total));
  const y = (v) => 212 - (195 * (v - min)) / (max - min || 1);
  const x = (i) => (i / splits.length) * 600;
  return (
    <div className="compare-view">
      <button className="text-btn" onClick={onBack}>
        <ArrowLeft size={15} /> Retour à la séance
      </button>
      <div className="compare-hero">
        <div>
          <div className="eyebrow">
            <i className="marks" />
            Parcours similaire · {distanceLabel(current.distance)}
          </div>
          <h3>{detail.name || current.strava_name || sports[current.type].label}</h3>
          <div className="gap-value">
            {gap ? duration(Math.abs(gap)) : "Temps identique"}{" "}
            <small>{gap > 0 ? "de mieux" : gap < 0 ? "de plus" : ""}</small>
          </div>
          <div className="hero-numbers">
            {[current, other].map((r, i) => (
              <div key={r.id}>
                <span>
                  {when(r)} · {distanceLabel(r.distance)}
                </span>
                <b>{duration((i ? previous : detail).duration_s || r.duration_s)}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="compare-map">
          <MapView rows={rows} mode="compare" series={detail.samples} selection={selected?.km} />
          {selected && (
            <span>
              Kilomètre {selected.km}　<b>{signed(-selected.gain)}</b>
            </span>
          )}
        </div>
      </div>
      {previous.loading ? (
        <div className="empty">Calcul des écarts…</div>
      ) : !selected ? (
        <div className="empty">
          {previous.error || "Seuls les temps totaux sont disponibles pour ces deux séances."}
          {previous.error && (
            <button className="text-btn" onClick={previous.retry}>
              Réessayer
            </button>
          )}
        </div>
      ) : (
        <div className="compare-splits">
          <section>
            <h2>Avance cumulée</h2>
            <p>
              Au{" "}
              <b>
                {selected.km}
                {selected.km === 1 ? "ᵉʳ" : "ᵉ"} kilomètre
              </b>
              ,{" "}
              {selected.gain === 0
                ? "les temps sont identiques"
                : (selected.gain > 0 ? "tu gagnes " : "tu perds ") + Math.abs(selected.gain) + " s"}
              . Écart cumulé de <b>{signed(selected.total)}</b>.
            </p>
            <svg
              viewBox="-25 0 650 246"
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setIndex(
                  Math.max(
                    0,
                    Math.min(
                      splits.length - 1,
                      Math.round(
                        ((((e.clientX - rect.left) * 650) / rect.width - 25) / 600) * splits.length,
                      ) - 1,
                    ),
                  ),
                );
              }}
            >
              <path d={"M0 " + y(0) + "H600"} stroke="var(--muted)" strokeDasharray="5 6" />
              <polygon
                points={
                  "0," + y(0) + " " + splits.map((s) => x(s.km) + "," + y(s.total)).join(" ") + " 600," + y(0)
                }
                fill="#0cce8c25"
              />
              <polyline
                points={"0," + y(0) + " " + splits.map((s) => x(s.km) + "," + y(s.total)).join(" ")}
                stroke="var(--accent)"
                fill="none"
                strokeWidth="3"
              />
              <path d={"M" + x(selected.km) + " 6V218"} stroke="var(--muted)" strokeDasharray="4 5" />
              {splits.map((lap) => (
                <g key={lap.km}>
                  <circle
                    cx={x(lap.km)}
                    cy={y(lap.total)}
                    r={lap === selected ? 7 : 4}
                    fill={lap === selected ? "#bbff3c" : "#fff"}
                    stroke="#006451"
                    strokeWidth="2"
                  />
                  {lap.km % Math.ceil(splits.length / 12) === 0 && (
                    <text x={x(lap.km)} y="240" textAnchor="middle" fill="currentColor">
                      {lap.km}
                    </text>
                  )}
                </g>
              ))}
            </svg>
            <small>
              Temps de déplacement sur les kilomètres complets communs. Le total inclut la fin du parcours.
            </small>
          </section>
          <section>
            <h2>Kilomètre par kilomètre</h2>
            <div className="split-row">
              <b>KM</b>
              <b>{when(current)}</b>
              <b>{when(other)}</b>
              <b>Écart</b>
            </div>
            {splits.map((lap, i) => (
              <button
                key={i}
                className="split-row"
                aria-pressed={selected === lap}
                onClick={() => setIndex(i)}
                onMouseEnter={() => setIndex(i)}
                onFocus={() => setIndex(i)}
              >
                <b>{lap.km}</b>
                <span>{paceLabel(lap.current)}</span>
                <span>{paceLabel(lap.previous)}</span>
                <b style={{ color: lap.gain < 0 ? "var(--sky)" : "var(--accent)" }}>{signed(-lap.gain)}</b>
              </button>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}

export function ActivityRoute({
  session,
  token,
  member,
  run,
  onSynced,
  viewer,
  onProfile,
  gps,
  onMap,
  access,
}) {
  const requestable = session.synced && !session.strava_activity_id && !session.from_archive;
  const shared = !!(requestable && access?.allowed(session.user_id));
  const detail = useDetail(session, token, true, shared);
  const { points, loading, error, samples } = detail;
  const linked = !!session.strava_activity_id,
    strength = session.type === "strength",
    swim = session.type === "swim";
  const seconds = session.duration_s || detail.duration_s;
  const efforts = sessionEfforts(session);
  const [otherId, setOther] = useState("");
  const [position, setPosition] = useState(null);
  const [paceColors, setPaceColors] = useState(false);
  const path = useMemo(() => (points?.length ? track(points) : null), [points]);
  const rows = useMemo(() => [{ ...session, points }], [points, session]);
  const series = useMemo(() => seriesFor(samples || [], swim), [samples, swim]);
  const index = Math.min(position ?? Math.floor(series.length * 0.5), series.length - 1);
  const point = series[index];
  const active = point?.xy || (point && path?.at(point.d / series.at(-1).d));
  const hasGraph = series.length > 1 && series.some((p) => p.pace != null || p.z != null);
  const shape = useMemo(
    () => gps.results.get(String(session.id))?.shape || path?.sample(32),
    [gps.results, session.id, path],
  );
  const matches = useMemo(
    () =>
      linked && seconds && shape
        ? gps.routes.filter(
            (r) =>
              r.id !== session.id &&
              r.strava_activity_id &&
              r.duration_s &&
              sameRoute({ ...session, shape }, r),
          )
        : [],
    [linked, seconds, shape, gps.routes, session],
  );
  const other = matches.find((r) => String(r.id) === otherId);
  if (other && path)
    return (
      <Comparison
        key={otherId}
        current={session}
        other={other}
        rows={rows}
        detail={detail}
        token={token}
        onBack={() => setOther("")}
      />
    );
  const msg = session.from_archive
    ? "Fichier partagé sans tracé GPS."
    : shared
      ? error || "Cette séance n’a pas de tracé partagé."
      : session.synced && !linked
        ? "Tracé GPS privé."
        : !token && Number(session.has_route)
          ? "Connecte-toi pour voir ce parcours partagé."
          : error || "Aucun tracé GPS disponible pour cette séance.";
  return (
    <article className="analysis">
      <div className={"analysis-top" + (strength ? " strength-only" : "")}>
        <div className="analysis-copy">
          <div className="eyebrow">
            <ProfilePhoto member={member} viewer={viewer} />
            <i className="marks" />
            {member.name}　/　{sports[session.type].label}　/　{dayjs(session.date).format("D MMMM YYYY")}{" "}
            {session.start_datetime?.slice(11, 16)}
          </div>
          <h3>{detail.name || session.strava_name || sports[session.type].label}</h3>
          <div className="big-value">
            {strength ? (
              duration(seconds)
            ) : (
              <>
                {km(session.distance)} <em>km</em>
              </>
            )}
          </div>
          {!strength && (
            <div className="hero-numbers">
              <div>
                <span>Durée</span>
                <b>{duration(seconds)}</b>
              </div>
              <div>
                <span>Allure / {swim ? "100 m" : "km"}</span>
                <b>{paceLabel((seconds * (swim ? 100 : 1000)) / session.distance)}</b>
              </div>
              {detail.elevation_m != null && (
                <div>
                  <span>Dénivelé +</span>
                  <b>{number(detail.elevation_m, 0)} m</b>
                </div>
              )}
            </div>
          )}
          {!strength && <small>Vitesse moy.　{speed(session.distance, seconds)}</small>}
          {efforts.length > 0 && (
            <dl className="session-efforts" aria-label="Meilleurs efforts Strava">
              {efforts.map(({ title, value }) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {matches.length > 0 && path && (
            <label className="choose-other">
              Comparer deux passages <ArrowLeftRight size={17} />
              <select aria-label="Comparer deux passages" value="" onChange={(e) => setOther(e.target.value)}>
                <option value="" disabled>
                  Choisir une séance
                </option>
                {matches.map((r) => (
                  <option key={r.id} value={r.id}>
                    {when(r)} · {distanceLabel(r.distance)} · {duration(r.duration_s)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {onMap && shape && (
            <button className="text-btn" onClick={onMap}>
              Retrouver ce tracé sur la carte <ChevronRight size={15} />
            </button>
          )}
        </div>
        {!strength && (
          <div className="analysis-map">
            {loading ? (
              <LoadingBlocks compact label="Chargement du tracé…" />
            ) : path ? (
              <MapView rows={rows} lineColor={sports[session.type].color}
                series={paceColors ? series : undefined} cursor={active} />
            ) : (
              <div className="route-empty">
                <MapPinOff size={24} />
                {msg}
                {requestable && <RouteRequest access={access} member={member} />}
                {error && (
                  <button className="text-btn" onClick={detail.retry}>
                    Réessayer
                  </button>
                )}
              </div>
            )}
            {path && series.length > 1 && series.some(p => p.pace) && (
              <button type="button" className="pace-key" aria-pressed={paceColors}
                aria-label="Colorer par allure" onClick={() => setPaceColors(value => !value)}
                title={paceColors ? "Revenir à la couleur du sport" : "Colorer par allure"}>
                {paceColors ? <>Plus lent <i /> Plus rapide <X size={14} /></> : <><i /> Colorer par allure</>}
              </button>
            )}
          </div>
        )}
      </div>
      {hasGraph && <ProfilePlot series={series} index={index} setIndex={setPosition} swim={swim} />}
      {detail.stream_error && (
        <small>
          Courbes indisponibles pour le moment.{" "}
          <button className="text-btn" onClick={detail.retry}>
            Réessayer
          </button>
        </small>
      )}
      <div className="route-footer inline">
        {linked && (
          <>
            <a
              className="strava-link"
              href={"https://www.strava.com/activities/" + session.strava_activity_id}
              target="_blank"
              rel="noreferrer"
            >
              <img src="/strava/strava-icon.svg" alt="" /> Voir sur Strava <ExternalLink size={13} />
            </a>
            <button
              className="text-btn"
              onClick={() =>
                run(async () =>
                  onSynced(
                    await apiJson(
                      "POST",
                      "/me/sessions/" + encodeURIComponent(session.id) + "/sync",
                      null,
                      token,
                    ),
                  ),
                )
              }
            >
              <RefreshCw size={15} /> Actualiser la séance
            </button>
          </>
        )}
        {onProfile && (
          <button className="text-btn" onClick={onProfile}>
            Profil de {member.name} <ChevronRight size={15} />
          </button>
        )}
      </div>
    </article>
  );
}
