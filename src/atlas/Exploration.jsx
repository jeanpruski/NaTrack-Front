import React from "react";
import { CalendarDays, CalendarRange, Globe2, LockKeyhole, MapPinned, Route } from "lucide-react";
import { PlaceLabels } from "./MapView";
import { Atlas } from "./Explorer";
import { Places } from "./Places";
import { NewPaths } from "./NewPaths";
import { Reports } from "./Reports";
import { useExploration } from "./useExploration";

const explorer = [
  ["carte", "Carte GPS", MapPinned],
  ["chemins", "Nouveaux chemins", Route],
  ["villes", "Villes et pays", Globe2],
];
const reports = [
  ["annuel", "Annuel", CalendarDays],
  ["mensuel", "Mensuel", CalendarRange],
];
export function Exploration(props) {
  const { view, gps, visit, own, focus } = props;
  const data = useExploration(gps, view);
  const report = reports.some(([key]) => key === view);
  return (
    <PlaceLabels.Provider value={data.nearest}>
      <div className="exploration">
        <div className="explore-tabs">
          {(report ? reports : explorer).map(([key, title, Icon]) => (
            <button
              key={key}
              aria-pressed={key === (view === "lieu" ? "villes" : view)}
              onClick={() => visit(key)}
            >
              <Icon size={16} />
              {title}
            </button>
          ))}
          {gps.routes.length > 0 && (
            <small>
              <LockKeyhole size={13} />
              {own ? "Mes tracés" : "Tracés partagés"}
            </small>
          )}
        </div>
        {view === "carte" && <Atlas {...props} explore={data} onDiscover={(id) => visit("chemins", id)} />}
        {view === "chemins" && <NewPaths {...props} explore={data} />}
        {(view === "villes" || view === "lieu") && (
          <Places {...props} focus={view === "lieu" ? focus : null} explore={data} />
        )}
        {report && <Reports {...props} explore={data} annual={view === "annuel"} />}
      </div>
    </PlaceLabels.Provider>
  );
}
