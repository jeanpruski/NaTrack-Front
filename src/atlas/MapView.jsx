import React, { createContext, lazy, Suspense, useState } from "react";
export const PlaceLabels = createContext(null);
export const MapPreference = createContext(null);
export function MapSettings({ children }) {
  const preference = useState(false);
  return <MapPreference.Provider value={preference}>{children}</MapPreference.Provider>;
}
const TrackMap = lazy(() => import("./TrackMap"));
export function MapView(props) {
  return (
    <Suspense fallback={<div className="empty">Chargement GPS…</div>}>
      <TrackMap {...props} />
    </Suspense>
  );
}
