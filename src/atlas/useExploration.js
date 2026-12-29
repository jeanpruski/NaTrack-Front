import { useState, useEffect, useMemo } from "react";
import { cityIndex, locateRoute } from "./geography";
import { discoveries } from "./discovery";

let lookup;
function gazetteer() {
  if (!lookup)
    lookup = fetch("/atlas/towns-v1.txt")
      .then((response) => {
        if (!response.ok) throw Error();
        return response.text();
      })
      .then(cityIndex)
      .catch((error) => {
        lookup = null;
        throw error;
      });
  return lookup;
}

export function useExploration(gps, view) {
  const [index, setIndex] = useState(null);
  const [attempt, retry] = useState(0);
  const reports = ["mensuel", "annuel"].includes(view);
  const needCities = gps.routes.length > 0;
  useEffect(() => {
    if (!needCities) return;
    let active = true;
    setIndex(null);
    gazetteer()
      .then((nearest) => {
        if (active) setIndex({ nearest });
      })
      .catch(() => {
        if (active) setIndex({ error: true });
      });
    return () => {
      active = false;
    };
  }, [needCities, attempt]);
  const nearest = index?.nearest;
  const locations = useMemo(() => {
    const list = new Map();
    if (needCities && nearest)
      for (const row of gps.routes) list.set(String(row.id), locateRoute(row, nearest));
    return list;
  }, [needCities, nearest, gps.routes]);
  const analyse = reports || view === "chemins";
  const paths = useMemo(
    () => (analyse && !gps.loading && !gps.error ? discoveries(gps.allRoutes) : new Map()),
    [analyse, gps.loading, gps.error, gps.allRoutes],
  );
  return {
    paths,
    locations,
    nearest,
    loading: gps.loading || (needCities && !index),
    error: index?.error,
    retry: () => retry((a) => a + 1),
  };
}
