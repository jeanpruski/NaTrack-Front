import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Flag, Footprints, Medal } from "lucide-react";
import dayjs from "dayjs";
import { apiGet } from "../utils/api";
import { capFirst } from "../utils/strings";
import {
  dateKey,
  distanceLabel,
  duration,
  km,
  plural,
  sports,
  statsFor,
  types,
  recordsFor,
} from "../utils/appUtils";
import { PROGRESS_GOALS } from "../constants/dashboard";

export function Calendar({ rows, period, onDay }) {
  const first = dayjs(period.from || rows.at(-1)?.date).startOf("month");
  const last = dayjs(period.to || rows[0]?.date).startOf("month");
  const [month, setMonth] = useState(() => dayjs(rows[0]?.date || period.to || undefined).startOf("month"));
  const byDay = useMemo(() => {
    const groups = new Map();
    for (const row of rows) {
      if (!groups.has(row.date)) groups.set(row.date, []);
      groups.get(row.date).push(row);
    }
    return groups;
  }, [rows]);
  return (
    <section className="panel calendar">
      <div className="panel-head">
        <h2>
          <CalendarDays />
          {capFirst(month.format("MMMM YYYY"))}
        </h2>
        <div className="inline">
          <button
            className="icon-btn"
            aria-label="Mois précédent"
            disabled={!month.isAfter(first)}
            onClick={() => {
              setMonth(month.subtract(1, "month"));
            }}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            className="icon-btn"
            aria-label="Mois suivant"
            disabled={!month.isBefore(last)}
            onClick={() => {
              setMonth(month.add(1, "month"));
            }}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div className="days">
        {["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"].map((day) => (
          <small key={day}>{day}</small>
        ))}
        {Array.from({ length: month.daysInMonth() }, (_, i) => {
          const date = dateKey(month.date(i + 1));
          const events = byDay.get(date) || [];
          const stats = statsFor(events);
          const title = events.length
            ? [
                plural(events.length, "séance"),
                stats.distanceCount && distanceLabel(stats.total),
                stats.strength && `Renforcement · ${duration(stats.strength)}`,
              ]
                .filter(Boolean)
                .join(" · ")
            : "Aucune séance";
          return (
            <button
              key={date}
              style={i === 0 ? { gridColumnStart: ((month.day() + 6) % 7) + 1 } : undefined}
              title={title}
              aria-label={`${dayjs(date).format("D MMMM")} · ${title}`}
              disabled={!events.length}
              aria-haspopup="dialog"
              onClick={() => onDay(events)}
            >
              {i + 1}
              <span>
                {types
                  .filter((type) => stats[type])
                  .map((type) => (
                    <i key={type} style={{ background: sports[type].color }} />
                  ))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function ProfileStats({ rows, profile, stats, token, revision, owner, byTime }) {
  const [shoe, setShoe] = useState(null);
  const { id, shoe_name: name, shoe_start_date: since, shoe_target_km: target } = profile;
  useEffect(() => {
    setShoe(null);
    if (byTime || !since || !name || !(target > 0)) return;
    const ctrl = new AbortController();
    const path = owner ? "/me/shoe-progress" : `/users/${id}/sessions/public?type=run&from=${since}`;
    apiGet(path, owner ? token : null, ctrl.signal)
      .then((result) => {
        if (!ctrl.signal.aborted)
          setShoe(owner ? Number(result.used_m) : result.reduce((sum, s) => sum + Number(s.distance), 0));
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [id, name, since, target, owner, token, revision, byTime]);

  const { best, bestWeek, longestStreak } = useMemo(() => recordsFor(rows, byTime), [rows, byTime]);
  const months = new Map();
  for (const row of rows) {
    if (!byTime && row.type === "strength") continue;
    const key = row.date.slice(0, 7);
    months.set(key, (months.get(key) || 0) + (byTime ? row.duration_s : row.distance));
  }
  return (
    <section className="panel personal">
      <div className="panel-head">
        <h2>
          <Medal />
          Repères
        </h2>
      </div>
      <div className="records">
        <div>
          Plus longue séance
          <b>
            {byTime
              ? duration(stats.longestStrength)
              : stats.distanceCount
                ? distanceLabel(stats.longest)
                : "—"}
          </b>
        </div>
        <div>
          {byTime ? "Durée moyenne" : "Distance moyenne"}
          <b>
            {byTime
              ? duration(Math.round(stats.seconds / rows.length))
              : stats.distanceCount
                ? distanceLabel(Math.round(stats.total / stats.distanceCount))
                : "—"}
          </b>
        </div>
        <div>
          Jours actifs<b>{stats.days.size}</b>
        </div>
        <div>
          Séances chronométrées
          <b>
            {stats.timedCount} / {rows.length}
          </b>
        </div>
      </div>
      {bestWeek && (
        <details>
          <summary>
            <Medal size={16} />
            Records de la période
          </summary>
          <div className="records">
            {types
              .filter((type) => best[type])
              .map((type) => (
                <div key={type}>
                  {sports[type].label}
                  <b>
                    {type === "strength"
                      ? duration(best[type].duration_s)
                      : distanceLabel(best[type].distance)}
                  </b>
                  <small>{dayjs(best[type].date).format("D MMM YYYY")}</small>
                </div>
              ))}
            <div>
              Meilleure semaine
              <b>{byTime ? duration(bestWeek.duration_s) : distanceLabel(bestWeek.distance)}</b>
              <small>Du {dayjs(bestWeek.date).format("D MMM YYYY")}</small>
            </div>
            <div>
              Série la plus longue<b>{plural(longestStreak, "jour")}</b>
            </div>
          </div>
        </details>
      )}
      {months.size > 1 && (
        <div className="inline comparison">
          {[...months]
            .slice(0, 2)
            .reverse()
            .map(([month, value]) => (
              <span key={month}>
                {capFirst(dayjs(month).format("MMM YYYY"))}{" "}
                <b>{byTime ? duration(value, true) : `${km(value)} km`}</b>
              </span>
            ))}
        </div>
      )}
      {!byTime && shoe !== null && (
        <div className="goal">
          <span>
            <Footprints size={16} />
            {name} · course
          </span>
          <b>
            {km(shoe)} / {target} km
          </b>
          <progress value={shoe / 1000} max={Number(target)} />
        </div>
      )}
      {!byTime && (
        <details>
          <summary>
            <Flag size={16} />
            Objectifs de distance
          </summary>
          {PROGRESS_GOALS.map(({ label, id, targetMeters }) => (
            <div key={id} className="goal">
              <span>{label}</span>
              <b>
                {km(targetMeters)} km · {Math.floor((stats.total * 100) / targetMeters)} %
              </b>
              <progress value={stats.total} max={targetMeters} />
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
