import { KmTotal } from "../components/Motion";
import React from "react";
import { ArrowUpRight, LoaderCircle } from "lucide-react";
import { duration, number, speed } from "../utils/appUtils";
import { paceLabel } from "./geometry";
import { MapView } from "./MapView";

export function TraceLoading({ compact = false }) {
  return (
    <span role="status" className={compact ? "trace-loading" : "trace-loading action-lime"}>
      <LoaderCircle aria-hidden size={compact ? 15 : 19} className="spin" />
      {compact ? "Chargement GPS…" : "Chargement des tracés GPS…"}
    </span>
  );
}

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
              <KmTotal meters={stats.total} /> <em>km</em>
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
      {!gps.routes.length && gps.loadingFor(rows) && <TraceLoading />}
      {onMap && (
        <button className="action-lime" onClick={onMap}>
          Explorer mes tracés <ArrowUpRight size={17} />
        </button>
      )}
    </section>
  );
}

// Sans GPS, le motif reprend les volumes réels des dernières séances.
export function Signature({ rows, byTime }) {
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
