import React, { useMemo, useState } from "react";
import { pageTransition } from "../utils/pageTransition";
import { usePageState } from "../hooks/usePageState";
import dayjs from "dayjs";
import { ArrowUpRight, ChevronLeft, ChevronRight, MapPinOff, RefreshCw } from "lucide-react";
import { SportIcon } from "../components/Sport";
import { byDaySequence, dateKey, distanceLabel, duration, plural, speed, sports, statsFor, types } from "../utils/appUtils";
import { groupLocations, localSpots } from "./geography";
import { groupRoutes, thumbnail } from "./geometry";
import { MapView } from "./MapView";

export function Trace({ points }) {
  return (
    <svg viewBox="0 0 100 100" className="thumb" aria-hidden="true">
      <polyline
        points={thumbnail(points)}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}
const metric = row => row.type === "strength" ? duration(row.duration_s, true) : distanceLabel(row.distance);

function CalendarActivity({ event, gps }) {
  const points = gps.results.get(String(event.id))?.points;
  return (
    <div className={"cell-sport " + event.type}>
      {points?.length ? <Trace points={points} /> : <SportIcon type={event.type} size={34} />}
      <small>{metric(event)}</small>
    </div>
  );
}

function DayMosaic({ events, gps }) {
  const visible = events.slice(0, 4);
  return (
    <div className="day-mosaic" data-count={visible.length} aria-hidden="true">
      {visible.map(event => <CalendarActivity key={event.id} event={event} gps={gps} />)}
    </div>
  );
}

function openFromMap(event, row, onOpen) {
  const source = event.currentTarget.querySelector(".thumb") ||
    event.currentTarget.closest(".day-preview")?.querySelector(".geo-map");
  if (source) pageTransition(() => onOpen(row), source, "dialog.route-dialog .analysis-map");
  else onOpen(row);
}

function SessionPreview({ row, gps, onOpen }) {
  const shape = gps.results.get(String(row.id));
  return (
    <article className="day-preview" style={{ "--sport": sports[row.type].color }}>
      <div className={shape ? "mini-map" : "mini-map sport-cover"}>
        {shape ? <MapView rows={[shape]} compact lineColor={sports[row.type].color} /> : <SportIcon type={row.type} size={80} />}
      </div>
      <div className="day-copy">
        <div className="eyebrow">{dayjs(row.date).format("dddd D MMMM YYYY")}</div>
        <h3>{row.strava_name || sports[row.type].label}</h3>
        <dl>
          {row.type !== "strength" && (
            <div>
              <dt>Distance</dt>
              <dd>{distanceLabel(row.distance)}</dd>
            </div>
          )}
          <div>
            <dt>Durée</dt>
            <dd>{duration(row.duration_s)}</dd>
          </div>
          {!!row.distance && !!row.duration_s && (
            <div>
              <dt>Vitesse moy.</dt>
              <dd>{speed(row.distance, row.duration_s)}</dd>
            </div>
          )}
        </dl>
        <button className="action-lime" onClick={event => openFromMap(event, row, onOpen)}>
          Voir la séance <ArrowUpRight size={17} />
        </button>
      </div>
    </article>
  );
}

export function TravelCalendar({ rows, period, gps, onOpen, onDay }) {
  const first = dayjs(period.from || rows.at(-1)?.date).startOf("month");
  const last = dayjs(period.to || rows[0]?.date).startOf("month");
  const [monthKey, selectMonth] = usePageState("month", rows[0]?.date || period.to || undefined);
  const month = dayjs(monthKey).startOf("month");
  const setMonth = (next) => selectMonth(dateKey(next));
  const [picked, setPicked] = usePageState("picked", null);
  const items = rows.filter((r) => r.date.startsWith(month.format("YYYY-MM")));
  const stats = statsFor(items);
  const days = new Map();
  for (const item of items) {
    if (!days.has(item.date)) days.set(item.date, []);
    days.get(item.date).push(item);
  }
  for (const events of days.values()) events.sort(byDaySequence);
  const active = items.find((r) => r.id === picked) || days.get(items[0]?.date)?.[0];
  const offset = (month.day() + 6) % 7;
  const cells = Math.ceil((month.daysInMonth() + offset) / 7) * 7;
  return (
    <section className="travel panel">
      <div className="month-head">
        <div className="inline">
          <h2>{month.format("MMMM YYYY")}</h2>
          <button
            className="icon-btn"
            aria-label="Mois précédent"
            disabled={!month.isAfter(first)}
            onClick={() => setMonth(month.subtract(1, "month"))}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="icon-btn"
            aria-label="Mois suivant"
            disabled={!month.isBefore(last)}
            onClick={() => setMonth(month.add(1, "month"))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="hero-numbers">
          {[
            [items.length, "Séances"],
            [distanceLabel(stats.total), "Distance"],
            [duration(stats.seconds, true), "Durée cumulée"],
          ].map(([value, label]) => (
            <div key={label}>
              <b>{value}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="month-body">
        <div>
          <div className="month-grid" key={month.format("YYYY-MM")}>
            {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => (
              <b key={d}>{d}</b>
            ))}
            {Array.from({ length: cells }, (_, i) => {
              const day = month.add(i - offset, "day");
              const events = days.get(dateKey(day)) || [];
              const row = events[0];
              const multiple = events.length > 1;
              const summary = events.map(event => sports[event.type].label + " · " + metric(event)).join(" / ");
              return (
                <button
                  key={i}
                  style={{ "--wave": Math.floor(i / 7) + i % 7 }}
                  className={month.isSame(day, "month") ? "" : "outside"}
                  disabled={!row}
                  aria-pressed={!!row && active.date === row.date}
                  title={multiple ? summary : undefined}
                  aria-label={
                    day.format("D MMMM YYYY") +
                    (row ? " · " + plural(events.length, "séance") + " · " + summary : "")
                  }
                  onClick={event => {
                    if (events.length > 1) return onDay(events);
                    if (row.id === active.id || window.matchMedia("(max-width: 760px)").matches) openFromMap(event, row, onOpen);
                    else setPicked(row.id);
                  }}
                >
                  <span>{day.date()}</span>
                  {events.length > 4 && <b>×{events.length}</b>}
                  {multiple ? <DayMosaic events={events} gps={gps} /> :
                    row && <CalendarActivity event={row} gps={gps} />}
                </button>
              );
            })}
          </div>
          <div className="legend">
            {types.filter((t) => items.some((row) => row.type === t)).map((t) => (
              <span key={t}>
                <i style={{ background: sports[t].color }} />
                {sports[t].label}
              </span>
            ))}
          </div>
        </div>
        {active ? (
          <SessionPreview row={active} gps={gps} onOpen={onOpen} />
        ) : (
          <div className="empty">Aucune séance ce mois-ci.</div>
        )}
      </div>
    </section>
  );
}

export function Atlas({ gps, onOpen, period, focus, onDiscover, visit, explore }) {
  const { routes, loading, error, retry } = gps;
  const [frequentFirst, setFrequentFirst] = usePageState("frequent", false);
  const groups = useMemo(() => groupRoutes(routes, frequentFirst), [routes, frequentFirst]);
  const [mode, setMode] = usePageState("mapMode", "heat");
  const [id, setId] = usePageState("routeId", focus);
  const selected = groups.find((g) => g.some((r) => r.id === id));
  const shown = selected || routes;
  const [limit, setLimit] = useState(15);
  const { locations, nearest } = explore;
  const place = useMemo(() => {
    if (!nearest || !routes.length) return null;
    const city = groupLocations(routes, locations).find(
      (c) => c.id === locations.get(String(routes[0].id))?.id,
    );
    if (!city) return null;
    const best = localSpots(city, nearest).find((spot) => spot.rows.includes(routes[0]));
    return (
      best && {
        ...best,
        name:
          best.name.startsWith("Secteur") || best.name === "Centre"
            ? city.name + " · " + best.name
            : best.name,
      }
    );
  }, [nearest, locations, routes]);
  const pins =
    mode === "heat" && !selected && place && place.rows.length > 1
      ? [
          {
            title: "Explorer cette ville",
            point: place.point,
            value: place.name,
            label: plural(place.rows.length, "passage"),
            callout: true,
            size: 18,
            action: () => visit("lieu", routes[0].id),
          },
        ]
      : undefined;
  return (
    <section className="atlas-screen">
      <aside>
        <div className="eyebrow">
          <i className="marks" />
          {period.label}
        </div>
        <h2>Carte GPS</h2>
        <p>{loading ? "Chargement des tracés…" : plural(routes.length, "tracé") + " GPS"}</p>
        {shown.length > 0 && (
          <button className="inline atlas-discover" onClick={() => onDiscover(shown[0].id)}>
            Nouveaux chemins du {dayjs(shown[0].date).format("D MMM")} <ArrowUpRight size={15} />
          </button>
        )}
        <div className="map-filter">
          {[
            ["heat", "Fréquence"],
            ["routes", "Parcours"],
          ].map(([key, title]) => (
            <button
              key={key}
              aria-pressed={mode === key}
              onClick={() => {
                setMode(key);
                setId(null);
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <div className="atlas-index">
          <b>
            {selected ? "Sorties sur ce parcours" : frequentFirst ? "Parcours fréquents" : "Parcours récents"}
          </b>
          {selected ? (
            <button onClick={() => setId(null)}>Tous les parcours</button>
          ) : (
            groups.length > 1 && (
              <button onClick={() => setFrequentFirst(!frequentFirst)}>
                {frequentFirst ? "Par date" : "Par fréquence"}
              </button>
            )
          )}
        </div>
        <div className="route-list" key={selected ? selected[0].id : String(frequentFirst)}>
          {selected
            ? selected.map((row) => (
                <button key={row.id} onClick={() => onOpen(row)}>
                  <Trace points={row.points} />
                  <span>
                    <b>{dayjs(row.date).format("D MMM YYYY")}</b>
                    <small>
                      {distanceLabel(row.distance)} · {duration(row.duration_s)}
                    </small>
                  </span>
                  <ChevronRight size={14} />
                </button>
              ))
            : groups.slice(0, limit).map((group) => {
                const row = group[0];
                return (
                  <button key={row.id} onClick={() => setId(row.id)}>
                    <Trace points={row.points} />
                    <span>
                      <b>{row.strava_name || sports[row.type].label}</b>
                      <small>
                        {dayjs(row.date).format("D MMM")} · {distanceLabel(row.distance)} ·{" "}
                        {plural(group.length, "sortie")}
                      </small>
                    </span>
                    <ChevronRight size={14} />
                  </button>
                );
              })}
          {!selected && groups.length > limit && (
            <button onClick={() => setLimit((n) => n + 20)}>Afficher la suite</button>
          )}
        </div>
        {error && (
          <button onClick={retry}>
            <RefreshCw size={14} /> Réessayer
          </button>
        )}
      </aside>
      <div className="atlas-globe">
        {shown.length ? (
          <>
            <MapView
              rows={shown}
              markers={pins}
              mode={mode}
              focusLatest={!selected}
              onClearSelection={selected && routes.length > 1 ? () => setId(null) : undefined}
            />
            {mode === "heat" && (
              <div className="heat-key">
                Fréquence de passage
                <i />
                <span>
                  Occasionnel<b>Fréquent</b>
                </span>
              </div>
            )}
            <button className="action-lime" onClick={() => onOpen(shown[0])}>
              Voir la sortie du {dayjs(shown[0].date).format("D MMM")} <ArrowUpRight size={17} />
            </button>
          </>
        ) : (
          <div className="geo-empty">
            {loading ? <RefreshCw className="spin" /> : <MapPinOff />}
            {loading
              ? "Chargement…"
              : error || "Aucun tracé disponible sur cette sélection. Les séances restent dans ton bilan."}
          </div>
        )}
      </div>
    </section>
  );
}
