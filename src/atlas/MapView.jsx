import React, { createContext, lazy, Suspense, useState } from "react";
import { LoadingBlocks } from "../components/Motion";
export const PlaceLabels = createContext(null);
export const MapPreference = createContext(null);
export function MapSettings({ children }) {
  const preference = useState(false);
  return <MapPreference.Provider value={preference}>{children}</MapPreference.Provider>;
}
const TrackMap = lazy(() => import("./TrackMap"));
export function MapView(props) {
  return (
    <Suspense fallback={<LoadingBlocks compact label="Chargement GPS…" />}>
      <TrackMap {...props} />
    </Suspense>
  );
}
