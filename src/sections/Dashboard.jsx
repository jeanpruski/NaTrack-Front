import React, { useEffect, useMemo, useState } from "react";
import { Flag, Footprints, Medal } from "lucide-react";
import dayjs from "dayjs";
import { apiGet } from "../utils/api";
import { capFirst } from "../utils/strings";
import { distanceLabel, duration, km, plural, sports, types, recordsFor } from "../utils/appUtils";
import { PROGRESS_GOALS } from "../constants/dashboard";

export function ProfileStats({ rows, profile, stats, token, revision, owner, byTime }) {
  const [shoe, setShoe] = useState(null);
  const {
    id, shoe_name: name, shoe_start_date: since, shoe_target_km: target, shoe_initial_m: initial = 0,
  } = profile;
  useEffect(() => {
    setShoe(null);
    if (byTime || !since || !name || !(target > 0)) return;
    const ctrl = new AbortController();
    const path = owner ? "/me/shoe-progress" : `/users/${id}/sessions/public?type=run&from=${since}`;
    apiGet(path, owner ? token : null, ctrl.signal)
      .then((result) => {
        if (!ctrl.signal.aborted)
          setShoe(
            owner ? Number(result.used_m) : result.reduce((sum, s) => sum + Number(s.distance), Number(initial)),
          );
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [id, name, since, target, initial, owner, token, revision, byTime]);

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
          Statistiques de la période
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
