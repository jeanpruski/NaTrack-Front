import React, { useMemo, useState } from "react";
import dayjs from "dayjs";
import { ArrowUpRight, Trophy } from "lucide-react";
import { duration, number, speed, distanceLabel, recordsFor, sports, dateKey } from "../utils/appUtils";
import { paceLabel } from "./geometry";
import { MapView } from "./MapView";

function Marks() {
  return <i aria-hidden className="marks" />;
}

export function Bilan({ rows, stats, byTime, mode, period, gps, onMap, profile }) {
  const hasPace = ["run", "swim"].includes(mode);
  const ascent = gps.routes.filter((r) => r.elevation_m != null);
  const unit = mode === "swim" ? 100 : 1000;
  const metrics = [
    [rows.length, "Séances"],
    [
      duration(byTime ? Math.round(stats.seconds / rows.length) : stats.seconds, true),
      byTime ? "Durée moyenne" : "Durée cumulée",
    ],
    byTime
      ? [duration(stats.longestStrength, true), "Plus longue séance"]
      : hasPace
        ? [
            paceLabel((unit * stats.distanceSeconds) / stats.timedMeters),
            unit === 100 ? "Allure / 100 m" : "Allure / km",
          ]
        : [speed(stats.timedMeters, stats.distanceSeconds), "Vitesse moy."],
    ascent.length
      ? [
          number(
            ascent.reduce((n, r) => n + r.elevation_m, 0),
            0,
          ) + " m",
          ascent.length === stats.distanceCount ? "Dénivelé positif" : "D+ · " + ascent.length + " séances",
        ]
      : [stats.days.size, "Jours actifs"],
  ];
  return (
    <section className="bilan-hero" aria-label="Bilan de la période">
      <div className="hero-art" aria-hidden>
        {gps.routes.length ? (
          <MapView rows={gps.routes} mode="heat" compact focusLatest />
        ) : (
          <Signature rows={rows} byTime={byTime} />
        )}
      </div>
      <div className="hero-copy">
        <div className="eyebrow">
          <Marks />
          {profile.name}　/　{byTime ? "Temps de renforcement" : "Distance cumulée"}　/　{period.label}
        </div>
        <div
          className={"big-value" + (byTime ? " hours" : "") + (stats.total >= 10000000 ? " extended" : "")}
        >
          {byTime ? (
            duration(stats.seconds, true)
          ) : (
            <>
              {number(stats.total / 1000, stats.total < 1000 ? 3 : 2)} <em>km</em>
            </>
          )}
        </div>
        <div className="hero-numbers">
          {metrics.map(([value, label]) => (
            <div key={label}>
              <b>{value}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
      {onMap && (
        <button className="action-lime" onClick={onMap}>
          {gps.loading ? "Chargement GPS…" : "Explorer mes tracés"} <ArrowUpRight size={17} />
        </button>
      )}
    </section>
  );
}

// Sans GPS, le motif reprend les volumes réels des dernières séances.
function Signature({ rows, byTime }) {
  const values = rows
    .slice(0, 55)
    .reverse()
    .map((r) => (byTime ? r.duration_s : r.distance));
  const max = Math.max(1, ...values);
  return (
    <svg viewBox="0 0 640 360" preserveAspectRatio="none" className="signature">
      {values.map((v, i) => (
        <path
          key={i}
          d={`M${((i + 1) * 555) / values.length - 15} 360 l${(v / max) * 100} ${(-v / max) * 310}`}
          stroke={i % 3 === 0 ? "#bcff32" : i % 3 === 1 ? "#00e7b6" : "#20b2ff"}
          strokeWidth={Math.min(14, 480 / values.length)}
        />
      ))}
    </svg>
  );
}

function cumulative(rows, start, end, byTime) {
  const from = dateKey(start),
    to = dateKey(end);
  const days = new Map();
  for (const r of rows) {
    if (r.date < from || r.date > to) continue;
    if (byTime ? !r.duration_s : !r.distance) continue;
    days.set(r.date, (days.get(r.date) || 0) + (byTime ? (r.duration_s || 0) / 3600 : r.distance / 1000));
  }
  let sum = 0;
  const list = [{ x: 0, y: 0, date: dateKey(start) }];
  const count = end.diff(start, "day") + 1;
  for (const date of [...days.keys()].sort()) {
    sum += days.get(date);
    list.push({ x: (dayjs(date).diff(start, "day") + 1) / count, y: sum, date });
  }
  return list;
}

export function Progression({ rows, matching, period, byTime, mode, onOpen, onCalendar }) {
  const [time, setTime] = useState(false);
  const [hover, setHover] = useState(null);
  const timed = byTime || time;
  const chart = useMemo(() => {
    const start = dayjs(period.from || rows.at(-1)?.date);
    const end = dayjs(period.to || rows[0]?.date);
    const today = dayjs().startOf("day");
    const until = end.isAfter(today) && !start.isAfter(today) ? today : end;
    const series = cumulative(rows, start, end, timed);
    const annual = /^\d{4}$/.test(period.label);
    const prior = annual
      ? cumulative(matching, start.subtract(1, "year"), end.subtract(1, "year"), timed)
      : [];
    const diffBase = prior.filter((p) => p.date <= dateKey(until.subtract(1, "year"))).at(-1)?.y;
    const value = series.filter((p) => p.date <= dateKey(until)).at(-1)?.y;
    const max = Math.max(series.at(-1).y, prior.at(-1)?.y || 0, 0.01);
    const factor = 10 ** Math.floor(Math.log10(max / 4));
    const top = Math.ceil(max / 4 / factor) * 4 * factor;
    const line = (arr) =>
      arr.map(({ x, y }, i) => (i ? "H" + x * 1000 + "V" + (230 - (220 * y) / top) : "M0 230")).join(" ");
    const ticks = Array.from({ length: annual ? 12 : 6 }, (_, i) =>
      annual
        ? start.add(i, "month").format("MMM")
        : start
            .add(Math.round((end.diff(start, "day") * i) / 5), "day")
            .format(end.diff(start, "month") > 9 ? "MMM YY" : "D MMM"),
    );
    return {
      start,
      end,
      series,
      prior,
      top,
      line,
      ticks,
      diff: diffBase ? (value / diffBase - 1) * 100 : null,
    };
  }, [rows, matching, period, timed]);
  const { start, end, series, prior, top, line, ticks, diff } = chart;
  const selected = hover == null ? series.at(-1) : series.filter((p) => p.x <= hover).at(-1);
  const fmt = (v) => (timed ? duration(Math.round(v * 3600), true) : number(v, 2) + " km");
  const x = hover ?? selected.x;
  const { best } = recordsFor(rows, byTime);
  const targetRecords = [5000, 10000, 21097.5, 42195]
    .map((m) => {
      const fastest = rows
        .filter((r) => r.type === "run" && r.duration_s && r.distance >= m && r.distance <= m * 1.015)
        .sort((a, b) => a.duration_s - b.duration_s)[0];
      return (
        fastest && {
          row: fastest,
          title: m === 21097.5 ? "Semi-marathon" : m === 42195 ? "Marathon" : distanceLabel(m),
          value: duration(fastest.duration_s),
        }
      );
    })
    .filter(Boolean);
  const highlights =
    mode === "run" && targetRecords.length
      ? targetRecords
      : Object.values(best).map((row) => ({
          row,
          title: sports[row.type].label,
          value: row.type === "strength" ? duration(row.duration_s) : distanceLabel(row.distance),
        }));
  return (
    <section className="progression panel">
      <div className="progress-left">
        <div className="panel-head">
          <h2>Progression</h2>
          {!byTime && (
            <div className="volume-metric">
              {["Distance", "Durée"].map((label, i) => (
                <button key={label} aria-pressed={timed === !!i} onClick={() => setTime(!!i)}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="trend-key">
          <span>{period.label}</span>
          {prior.length > 1 && <span>{start.year() - 1}</span>}
          {diff != null && (
            <b title="Écart cumulé à la même date">
              {diff > 0 ? "+" : ""}
              {number(diff, 1)} %
            </b>
          )}
        </div>
        {series.at(-1).y ? (
          <div className="trend">
            {[0, 1, 2, 3, 4].map((n) => (
              <div key={n} className="gridline" style={{ bottom: n * 22 + "%" }}>
                <span>
                  {number((top * n) / 4, 2)} {timed ? "h" : "km"}
                </span>
              </div>
            ))}
            <svg
              viewBox="0 0 1000 250"
              preserveAspectRatio="none"
              aria-label="Volume cumulé de la période"
              role="img"
              onPointerMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                setHover(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)));
              }}
              onPointerLeave={() => setHover(null)}
            >
              <defs>
                <linearGradient id="mint-fill" x2="0" y2="1">
                  <stop stopColor="#0de2a2" stopOpacity=".33" />
                  <stop offset="1" stopColor="#0de2a2" stopOpacity=".02" />
                </linearGradient>
              </defs>
              {prior.length > 1 && (
                <path
                  d={line(prior) + " H1000"}
                  fill="none"
                  stroke="#90aab4"
                  strokeDasharray="5 6"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              <path d={line(series) + " V230 Z"} fill="url(#mint-fill)" />
              <path
                d={line(series)}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.8"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <i style={{ left: x * 100 + "%", bottom: (88 * selected.y) / top + "%" }} />
            {hover != null && (
              <div className="trend-tip" style={{ left: Math.min(85, Math.max(15, x * 100)) + "%" }}>
                {start
                  .add(Math.max(0, Math.floor(x * (end.diff(start, "day") + 1)) - 1), "day")
                  .format("D MMM YYYY")}{" "}
                · {fmt(selected.y)}
              </div>
            )}
            <div className="trend-ticks">
              {ticks.map((t, i) => (
                <span key={i}>{t}</span>
              ))}
            </div>
          </div>
        ) : (
          <div className="empty">{timed ? "Aucune durée renseignée." : "Aucune distance renseignée."}</div>
        )}
      </div>
      <div className="highlights">
        <div className="panel-head">
          <h2>Repères</h2>
          <button className="text-btn" onClick={onCalendar}>
            Calendrier <ArrowUpRight size={15} />
          </button>
        </div>
        {highlights.map(({ row, title, value }) => (
          <button key={row.id} className="highlight" onClick={() => onOpen(row)}>
            <Trophy size={20} />
            <span>
              <b>{title}</b>
              <small>{dayjs(row.date).format("D MMM YYYY")}</small>
            </span>
            <strong>{value}</strong>
          </button>
        ))}
        {!rows.length && <div className="empty">Aucune séance sur cette période.</div>}
        {highlights === targetRecords && (
          <small>Meilleurs temps sur des séances complètes, jusqu’à 1,5 % au-dessus de la distance.</small>
        )}
      </div>
    </section>
  );
}
