import React, { useEffect, useState } from "react";
import { Flag, Footprints } from "lucide-react";
import { apiGet } from "../utils/api";
import { km } from "../utils/appUtils";
import { PROGRESS_GOALS } from "../constants/dashboard";

export function DistanceGoals({ profile, total, token, revision, owner }) {
  const [shoe, setShoe] = useState(null);
  const {
    id,
    shoe_name: name,
    shoe_start_date: since,
    shoe_target_km: target,
    shoe_initial_m: initial = 0,
  } = profile;
  useEffect(() => {
    setShoe(null);
    if (!since || !name || !(target > 0)) return;
    const ctrl = new AbortController();
    const path = owner ? "/me/shoe-progress" : `/users/${id}/sessions/public?type=run&from=${since}`;
    apiGet(path, owner ? token : null, ctrl.signal)
      .then((result) => {
        if (!ctrl.signal.aborted)
          setShoe(
            owner
              ? Number(result.used_m)
              : result.reduce((sum, s) => sum + Number(s.distance), Number(initial)),
          );
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [id, name, since, target, initial, owner, token, revision]);

  return (
    <section className="panel personal">
      {shoe !== null && (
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
      <details>
        <summary>
          <Flag size={16} />
          Objectifs de distance
        </summary>
        {PROGRESS_GOALS.map(({ label, id, targetMeters }) => (
          <div key={id} className="goal">
            <span>{label}</span>
            <b>
              {km(targetMeters)} km · {Math.floor((total * 100) / targetMeters)} %
            </b>
            <progress value={total} max={targetMeters} />
          </div>
        ))}
      </details>
    </section>
  );
}
