import React, { useEffect, useState } from "react";
import { Flag, Footprints, Medal } from "lucide-react";
import { apiGet } from "../utils/api";
import { distanceLabel, duration, km } from "../utils/appUtils";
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
