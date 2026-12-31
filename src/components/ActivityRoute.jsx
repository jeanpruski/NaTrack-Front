import "./ActivityRoute.css";
import React from "react";
import { ChevronRight } from "lucide-react";
import { byDaySequence, distanceLabel, duration, sports } from "../utils/appUtils";
import { SportIcon } from "./Sport";

export function DayActivities({ rows, onSelect }) {
  return (
    <div className="day-choices">
      {[...rows].sort(byDaySequence).map((row) => (
        <button key={row.id} onClick={() => onSelect(row)}>
          <span className={`sport-icon ${row.type}`}>
            <SportIcon type={row.type} />
          </span>
          <span>
            <strong>{row.strava_name || sports[row.type].label}</strong>
            <small>
              {[
                row.start_datetime?.slice(11, 16),
                row.distance > 0 && distanceLabel(row.distance),
                row.duration_s && duration(row.duration_s),
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </span>
          <ChevronRight size={17} />
        </button>
      ))}
    </div>
  );
}
