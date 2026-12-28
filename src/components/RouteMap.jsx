import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Map, Minus, Plus } from "lucide-react";

export default function RouteMap({ points }) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const fit = useRef(null);
  const [streets, setStreets] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const map = L.map(container.current, {
      zoomControl: false,
      minZoom: 1,
      maxZoom: 19,
      zoomSnap: 0.25,
      scrollWheelZoom: false,
      attributionControl: false,
    });
    mapRef.current = map;
    const line = L.polyline(points, { weight: 8, color: "#053f36", interactive: false }).addTo(map);
    L.polyline(points, { weight: 4, color: "#66f2ad", interactive: false }).addTo(map);
    const marker = (point, fillColor, radius) =>
      L.circleMarker(point, {
        color: "#073c36",
        weight: 2,
        fillColor,
        fillOpacity: 1,
        radius,
        interactive: false,
      }).addTo(map);
    marker(points[0], "#ffffff", 8);
    marker(points[points.length - 1], "#ff9866", 6);
    L.control.scale({ imperial: false, maxWidth: 85 }).addTo(map);
    fit.current = () => {
      map.invalidateSize();
      map.fitBounds(line.getBounds(), { padding: [38, 38], maxZoom: 17, animate: false });
    };
    fit.current();
    const observer = new ResizeObserver(() => fit.current?.());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      fit.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [points]);

  useEffect(() => {
    if (!streets) return;
    const map = mapRef.current;
    const attribution = L.control.attribution({ prefix: false }).addTo(map);
    const layer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    });
    const onError = () => setUnavailable(true);
    layer.on("tileerror", onError).addTo(map);
    return () => {
      layer.off("tileerror", onError).remove();
      attribution.remove();
    };
  }, [streets]);

  return (
    <div>
      <div className="map-frame">
        <div className="route-map" ref={container} role="region" aria-label="Tracé GPS de la séance" />
        <div className="route-controls">
          <button aria-label="Zoom avant" onClick={() => mapRef.current.zoomIn()}>
            <Plus size={18} />
          </button>
          <button aria-label="Zoom arrière" onClick={() => mapRef.current.zoomOut()}>
            <Minus size={18} />
          </button>
          <button aria-label="Recentrer le tracé" onClick={() => fit.current()}>
            <LocateFixed size={18} />
          </button>
        </div>
      </div>
      <div className="route-options inline">
        <div className="route-key inline">
          <i />
          Départ
          <i />
          Arrivée
        </div>
        <button
          className="text-btn"
          aria-pressed={streets}
          onClick={() => {
            setUnavailable(false);
            setStreets(!streets);
          }}
        >
          <Map size={16} /> {streets ? "Masquer la carte" : "Fond de carte"}
        </button>
      </div>
      <small className="map-disclosure" role="status">
        {unavailable
          ? "Le fond de carte est indisponible. Le tracé reste visible."
          : "Le fond de carte partage la zone affichée avec OpenStreetMap."}
      </small>
    </div>
  );
}
