import React, { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import {
  ArrowUpRight,
  CalendarDays,
  Flag,
  Footprints,
  MapPinned,
  Route,
  TrendingUp,
  TrendingDown,
  Trophy,
  Timer,
} from "lucide-react";
import { SportIcon } from "../components/Sport";
import { rankingFor } from "../sections/GlobalDashboard";
import { Medal } from "../sections/Scoreboard";
import { apiGet } from "../utils/api";
import {
  km,
  statsFor,
  speed,
  plural,
  normalizeSession,
  number,
  duration,
  sports,
  matchesSport,
  distanceLabel,
  recordsFor,
} from "../utils/appUtils";
import { runningRecords } from "../utils/runningRecords";
import { groupLocations } from "./geography";
import { MapView } from "./MapView";
import { Trace } from "./Explorer";
import { paceLabel } from "./geometry";
import { Signature } from "./Bilan";

export const metric = (stats, time) => (time ? stats.seconds : stats.total);
const format = (v, time) => (time ? duration(v, true) : distanceLabel(v));
const sportLabel = { all: "Tous les sports", land: "Terrestre" };
function PeriodHead({ items, mode, time, annual, previous, gps, visit, onOpen, label }) {
  const stats = statsFor(items);
  const unit = mode === "swim" ? 100 : 1000;
  const elevations = items.map((r) => gps.results.get(String(r.id))?.elevation_m).filter((v) => v != null);
  const avg = stats.timedMeters ? paceLabel((stats.distanceSeconds * unit) / stats.timedMeters) : null;
  const value = metric(stats, time),
    ratio = previous ? (value / previous - 1) * 100 : null;
  const delta = ratio < 0 ? <TrendingDown size={16} /> : <TrendingUp size={16} />;
  const routes = useMemo(() => gps.routes.filter((r) => r.date.startsWith(label)), [gps.routes, label]);
  const statsList = [
    [items.length, "Séances"],
    time
      ? [duration(Math.round(stats.seconds / (stats.timedCount || 1)), true), "Durée moy."]
      : [duration(stats.seconds, true), "Durée cumulée"],
    avg && !time ? [avg, unit === 100 ? "Allure / 100 m" : "Allure / km"] : [stats.days.size, "Jours actifs"],
    elevations.length
      ? [
          number(
            elevations.reduce((n, v) => n + Number(v), 0),
            0,
          ) + " m",
          elevations.length === stats.distanceCount ? "Dénivelé positif" : "D+ · " + plural(elevations.length, "séance"),
        ]
      : time
        ? [duration(stats.longestStrength, true), "Plus longue"]
        : [distanceLabel(stats.longest), "Plus longue"],
  ];
  if (stats.timedMeters && !["run", "swim"].includes(mode)) {
    statsList.push([speed(stats.timedMeters, stats.distanceSeconds), "Vitesse moy."]);
  }
  if (!elevations.length && avg && !time) statsList.push([stats.days.size, "Jours actifs"]);
  const date = dayjs(label + (annual ? "-01-01" : "-01"));
  return (
    <section className={"report-head " + (annual ? "annual" : "monthly")}>
      <div className="report-copy">
        <div className="eyebrow">
          <i className="marks" />
          {sports[mode]?.label || sportLabel[mode]}　/　{annual ? "Année " + label : date.format("MMMM YYYY")}
        </div>
        <div className={"big-value" + (time ? " hours" : "")}>
          {time ? (
            duration(value, true)
          ) : (
            <>
              {km(value)} <em>km</em>
            </>
          )}
        </div>
        {ratio !== null && (
          <div className="report-change">
            {delta}
            {ratio > 0 ? "+" : ""}
            {number(ratio, 1)} %{" "}
            <span>
              par rapport à{" "}
              {date.subtract(1, annual ? "year" : "month").format(annual ? "YYYY" : "MMMM YYYY")}
            </span>
          </div>
        )}
        <div className="hero-numbers">
          {statsList.map(([v, k]) => (
            <div key={k}>
              <b>{v}</b>
              <span>{k}</span>
            </div>
          ))}
        </div>
      </div>
      {annual ? (
        <>
          <div className="hero-art" aria-hidden>
            {routes.length ? (
              <MapView rows={routes} compact focusLatest mode="heat" />
            ) : (
              <Signature rows={items} byTime={time} />
            )}
          </div>
          {!!routes.length && (
            <button className="action-lime" onClick={() => visit("carte")}>
              <MapPinned size={18} />
              Explorer les tracés
              <ArrowUpRight size={17} />
            </button>
          )}
        </>
      ) : (
        <div className="month-traces">
          <div className="atlas-index">
            <b>Les séances du mois</b>
            <span>{plural(routes.length, "tracé")}</span>
          </div>
          <div>
            {items
              .slice()
              .reverse()
              .map((r) => {
                const points = gps.results.get(String(r.id))?.points;
                const title =
                  dayjs(r.date).format("D MMM") +
                  " · " +
                  sports[r.type].label +
                  " · " +
                  format(r.type === "strength" ? r.duration_s : r.distance, r.type === "strength");
                return (
                  <button key={r.id} title={title} aria-label={title} onClick={() => onOpen(r)}>
                    <small>{r.date.slice(8)}</small>
                    {points ? <Trace points={points} /> : <SportIcon type={r.type} size={34} />}
                  </button>
                );
              })}
          </div>
        </div>
      )}
    </section>
  );
}

function MonthGrid({ items, label, onDay, visit }) {
  const date = dayjs(label + "-01"),
    offset = (date.day() + 6) % 7;
  return (
    <article>
      <div className="report-title">
        <h3>{date.format("MMMM")}</h3>
        <button className="text-btn" onClick={() => visit("annuel", items[0].id)}>
          Année {date.year()} <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="report-grid">
        {[..."LMMJVSD"].map((c, i) => (
          <b key={i}>{c}</b>
        ))}
        {Array.from({ length: date.daysInMonth() + offset }, (_, i) => {
          const num = i - offset + 1;
          if (num < 1) return <span key={i} />;
          const rows = items.filter((r) => +r.date.slice(8) === num);
          return (
            <button
              key={i}
              disabled={!rows.length}
              aria-label={num + " " + date.format("MMMM") + " · " + plural(rows.length, "séance")}
              onClick={() => onDay(rows)}
            >
              {num}
            </button>
          );
        })}
      </div>
    </article>
  );
}

function MonthlyRanking({ users, token, revision, mode, label, onProfile }) {
  const [load, setLoad] = useState(null);
  const [retry, again] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([
      apiGet("/sessions", "", ctrl.signal),
      token ? apiGet("/team/imports", token, ctrl.signal) : [],
    ])
      .then(([all, shared]) => {
        if (ctrl.signal.aborted) return;
        const listed = new Set(all.map((r) => r.id));
        const rows = [...all, ...shared.filter((r) => !listed.has(r.id))]
          .map(normalizeSession)
          .filter((r) => r.type && !Number(r.is_bot) && !r.strava_activity_id);
        setLoad({ rows, token });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setLoad({ error: true, token });
      });
    return () => ctrl.abort();
  }, [token, revision, retry]);
  const previous = dayjs(label + "-01")
    .subtract(1, "month")
    .format("YYYY-MM");
  const monthRows = (key) =>
    (load?.token === token ? load?.rows || [] : []).filter(
      (r) => r.date.startsWith(key) && matchesSport(r.type, mode),
    );
  const current = monthRows(label),
    time = mode === "strength" || current.every((r) => r.type === "strength");
  const prior = rankingFor(users, monthRows(previous), time);
  const top = rankingFor(users, current, time).filter((u) => u.rank);
  const [expand, setExpand] = useState(false);
  return (
    <article>
      <div className="report-title">
        <h3>Classement</h3>
        {top.length > 3 && (
          <button onClick={() => setExpand(!expand)} className="text-btn">
            {expand ? "Podium" : "Tout voir"} <ArrowUpRight size={16} />
          </button>
        )}
      </div>
      {load?.error ? (
        <button className="text-btn" onClick={() => again((v) => v + 1)}>
          Réessayer
        </button>
      ) : !load ? (
        <small>Chargement…</small>
      ) : !top.length ? (
        <small>Aucune séance partagée.</small>
      ) : null}
      {top.slice(0, expand ? top.length : 3).map((u) => {
        const rank = prior.find((p) => p.id === u.id)?.rank;
        const move = rank ? rank - u.rank : 0;
        return (
          <button className="report-line" key={u.id} onClick={() => onProfile(u)}>
            <Medal rank={u.rank} />
            <span>{u.name}</span>
            {!!move && (
              <small className={move > 0 ? "gain" : "loss"}>
                {move > 0 ? "↗ +" : "↘ "}
                {move}
              </small>
            )}
            <b>{format(time ? u.strength : u.distance, time)}</b>
          </button>
        );
      })}
      {!!top.length && <small>Évolution depuis {dayjs(previous + "-01").format("MMMM")}</small>}
    </article>
  );
}

export function yearBars(items, time) {
  return Array.from({ length: 12 }, (_, i) => {
    const rows = items.filter((r) => Number(r.date.slice(5, 7)) === i + 1);
    return { rows, month: dayjs().month(i).startOf("month"), value: metric(statsFor(rows), time) };
  });
}
function YearChart({ bars, time, visit }) {
  const [count, toggle] = useState(false);
  const totals = bars.map((b) => (count ? b.rows.length : b.value));
  const max = Math.max(1, ...totals);
  return (
    <article>
      <div className="report-title">
        <h3>De mois en mois</h3>
        <div className="volume-metric">
          {[time ? "Durée" : "Distance", "Séances"].map((s, i) => (
            <button key={i} aria-pressed={count === !!i} onClick={() => toggle(!!i)}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="bar-unit">{count ? "Séances" : time ? "Heures" : "Kilomètres"}</div>
      <div className="report-bars">
        {bars.map(({ rows, month }, i) => {
          const n = totals[i];
          const title = month.format("MMMM") + " · " + (count ? plural(n, "séance") : format(n, time));
          return (
            <button
              key={i}
              className={n === max ? "peak" : ""}
              disabled={!rows.length}
              aria-label={title}
              title={title}
              onClick={() => visit("mensuel", rows[0].id)}
            >
              <small>{n ? (count ? n : time ? number(n / 3600, 1) : km(n)) : ""}</small>
              <i style={{ height: (100 * n) / max + "%" }} />
              <span>{month.format("MMM")}</span>
            </button>
          );
        })}
      </div>
    </article>
  );
}
function Highlights({ items, time, annual, paths, bars, visit, onOpen }) {
  const longest = items
    .filter((r) => (time ? r.duration_s : r.distance))
    .sort((a, b) => (time ? b.duration_s - a.duration_s : b.distance - a.distance))[0];
  const record = runningRecords(items);
  const best = record.find((r) => r.title === (annual ? "10 km" : "5 km")) || record[0];
  const month = bars.reduce((a, b) => (a.value >= b.value ? a : b));
  const fresh = items
    .map((row) => ({ row, value: paths.get(String(row.id))?.fresh || 0 }))
    .sort((a, b) => b.value - a.value)[0];
  const lines = [];
  if (annual && month.value)
    lines.push([
      CalendarDays,
      "Meilleur mois",
      month.month.format("MMMM"),
      format(month.value, time),
      () => visit("mensuel", month.rows[0].id),
    ]);
  if (longest)
    lines.push([
      Flag,
      "Plus longue séance",
      dayjs(longest.date).format("D MMM"),
      format(time ? longest.duration_s : longest.distance, time),
      () => onOpen(longest),
    ]);
  if (best)
    lines.push([
      Trophy,
      "Meilleur " + best.title,
      dayjs(best.row.date).format("D MMM"),
      best.value,
      () => onOpen(best.row),
    ]);
  if (fresh?.value && lines.length < 3)
    lines.push([
      Route,
      "Plus de nouveaux chemins",
      dayjs(fresh.row.date).format("D MMM"),
      distanceLabel(fresh.value),
      () => visit("chemins", fresh.row.id),
    ]);
  if (lines.length < 3) {
    const streak = recordsFor(items, time).longestStreak;
    lines.push([Timer, "Série la plus longue", "Jours consécutifs", plural(streak, "jour")]);
  }
  return (
    <article>
      <h3>{annual ? "Repères de l’année" : "Temps forts"}</h3>
      {lines.map(([Icon, title, subtitle, value, click]) => (
        <button key={title} className="report-line" disabled={!click} onClick={click}>
          <Icon size={20} />
          <span>
            {title}
            <small>{subtitle}</small>
          </span>
          <b>{value}</b>
        </button>
      ))}
    </article>
  );
}
export function Reports({
  rows,
  matching,
  gps,
  explore,
  mode,
  chooseMonth,
  visit,
  onOpen,
  annual,
  onDay,
  ...team
}) {
  const items = rows;
  const label = rows[0]?.date.slice(0, annual ? 4 : 7);
  if (!label) return null;
  const keys = annual ? [] : [...new Set(matching
    .filter(r => r.date.startsWith(label.slice(0, 4)))
    .map(r => r.date.slice(0, 7)))];
  const last = dayjs(label + (annual ? "-01-01" : "-01"))
    .subtract(1, annual ? "year" : "month")
    .format(annual ? "YYYY" : "YYYY-MM");
  const time = mode === "strength" || items.every((r) => r.type === "strength");
  const previous = metric(statsFor(matching.filter((r) => r.date.startsWith(last))), time);
  const bars = yearBars(items, time);
  const { locations, paths } = explore;
  const cities = groupLocations(items, locations),
    countries = groupLocations(items, locations, true);
  const sum = items.reduce((n, r) => n + (paths.get(String(r.id))?.fresh || 0), 0);
  const prime = cities[0];
  const navigate = (view, id) => {
    const month = view === "mensuel" && items.find((r) => r.id === id)?.date.slice(0, 7);
    visit(view, id, month || (view === "annuel" ? label.slice(0, 4) : label));
  };
  const target =
    items.find((r) => paths.get(String(r.id))?.fresh) || items.find((r) => paths.has(String(r.id)));
  return (
    <div className="report">
      {keys.length > 1 && (
        <div className="report-picker">
          <CalendarDays size={16} />
          <select
            aria-label="Mois du bilan"
            value={label}
            onChange={(e) => chooseMonth(e.target.value)}
          >
            {keys.map((key) => (
              <option key={key} value={key}>
                {dayjs(key + "-01").format("MMMM YYYY")}
              </option>
            ))}
          </select>
        </div>
      )}
      <PeriodHead {...{ items, annual, label, time, mode, gps, onOpen, previous }} visit={navigate} />
      {explore.loading && <p className="geo-credit">Analyse des tracés GPS…</p>}
      {explore.error && (
        <button className="text-btn" onClick={explore.retry}>
          Recharger les villes
        </button>
      )}
      {(target || prime) && (
        <div className="report-strip">
          {target && (
            <button onClick={() => navigate("chemins", target.id)}>
              <Route />
              <span>
                Nouveaux chemins<b>{distanceLabel(sum)}</b>
              </span>
              <ArrowUpRight />
            </button>
          )}
          {prime && (
            <>
              <button onClick={() => navigate("villes")}>
                <MapPinned />
                <span>
                  Terrains explorés
                  <b>
                    {plural(cities.length, "ville")} · {countries.length} pays
                  </b>
                </span>
                <ArrowUpRight />
              </button>
              <button onClick={() => navigate("lieu", prime.rows[0].id)}>
                <Footprints />
                <span>
                  Ville la plus fréquentée
                  <b>
                    {prime.name} · {plural(prime.rows.length, "sortie")}
                  </b>
                </span>
                <ArrowUpRight />
              </button>
            </>
          )}
        </div>
      )}
      <div className={"report-cols" + (annual ? " annual" : "")}>
        {annual ? (
          <YearChart {...{ bars, time }} visit={navigate} />
        ) : (
          <MonthGrid {...{ items, label, onDay }} visit={navigate} />
        )}
        <Highlights {...{ items, time, annual, paths, bars, onOpen }} visit={navigate} />
        {!annual && <MonthlyRanking {...team} {...{ mode, label }} />}
      </div>
      {prime && (
        <div className="geo-credit">
          Localités estimées ·{" "}
          <a href="/atlas/SOURCES.txt" rel="noreferrer" target="_blank">
            GeoNames · CC BY 4.0
          </a>
        </div>
      )}
    </div>
  );
}
