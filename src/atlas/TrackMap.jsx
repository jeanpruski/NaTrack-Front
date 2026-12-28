import React, { useContext, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Globe2, LocateFixed, Map, Minus, Plus } from "lucide-react";
import { MapPreference } from "./MapView";
import { heatLines, track } from "./geometry";

const heat = ["#148cff", "#43ceff", "#11d1ca", "#1de7a4", "#6ff677", "#c4ff37"];
export const colors = ["#baff37", "#4cdfff", "#1af5ae", "#52a4ff", "#b996ff"];
const speedColors = ["#1781fe", "#009dda", "#0db9b6", "#00cf91", "#61da34", "#b5f832"];
const streetURL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

// Leaflet 1.9 peut garder un dessin programmé après un recadrage suivi
// d'une fermeture immédiate (changement de profil ou retrait d'accès).
const RouteCanvas = L.Canvas.extend({
  _redraw() {
    if (this._map && this._ctx) L.Canvas.prototype._redraw.call(this);
  },
});

function paint(layer, rows, mode, series, selection) {
  function stroke(points, color, weight = 4, opacity = 1) {
    return L.polyline(points, { color, weight, opacity, interactive: false, smoothFactor: 0.6 }).addTo(layer);
  }
  function dot(point, color, radius = 5) {
    return L.circleMarker(point, {
      radius,
      weight: 2,
      color: "#fff",
      fillOpacity: 1,
      fillColor: color,
      interactive: false,
    }).addTo(layer);
  }
  if (mode === "heat") {
    heatLines(rows).forEach((bucket, i) => {
      if (!bucket.length) return;
      stroke(bucket, heat[i], 10 + i * 1.5, 0.1);
      stroke(bucket, heat[i], 2.4 + i * 0.5, 0.92);
    });
  } else if (mode === "routes") {
    // Dessiner la sortie la plus récente en dernier pour qu’elle reste visible.
    for (let i = rows.length - 1; i >= 0; i--) {
      stroke(rows[i].points, colors[i % colors.length], i === 0 ? 4.5 : 3.4, i === 0 ? 1 : 0.84);
    }
  } else {
    const { points, distance } = rows[0];
    const path = track(points);
    stroke(points, "#052636", 7, 0.88);
    stroke(points, mode === "compare" ? "#4bdcff" : "#04dbad", 3.8);
    if (mode !== "compare" && series?.length > 1 && series.some((s) => s.pace != null)) {
      const values = series
        .map((s) => s.pace)
        .filter(Boolean)
        .sort((a, b) => a - b);
      const low = values[Math.floor(values.length * 0.05)],
        high = values[Math.floor(values.length * 0.95)];
      const buckets = speedColors.map(() => []);
      const end = series.at(-1).d;
      const at = (p) => p.xy || path.at(p.d / end);
      let last = -1;
      for (let i = 1; i < series.length; i++) {
        const sample = series[i];
        if (!sample.pace) {
          last = -1;
          continue;
        }
        const idx = Math.max(0, Math.min(5, Math.round((5 * (high - sample.pace)) / (high - low || 1))));
        if (idx !== last) buckets[idx].push([at(series[i - 1])]);
        buckets[idx].at(-1).push(at(sample));
        last = idx;
      }
      buckets.forEach((b, i) => {
        if (b.length) stroke(b, speedColors[i], 4.6);
      });
    }
    if (selection) {
      const a = ((selection - 1) * 1000) / distance,
        b = (selection * 1000) / distance;
      const section = series?.filter((p) => p.d >= (selection - 1) * 1000 && p.d <= selection * 1000 && p.xy);
      const segment =
        section?.length > 1
          ? section.map((p) => p.xy)
          : Array.from({ length: 101 }, (_, i) => path.at(a + ((b - a) * i) / 100));
      stroke(segment, "#bcfc35", 8);
      dot(segment[0], "#082637");
      dot(segment.at(-1), "#082637");
    } else {
      dot(points[0], "#08c27c", 7);
      dot(points.at(-1), "#ff7651");
      const step = Math.max(1, Math.ceil(distance / 6000)) * 1000;
      for (let d = step; d < distance - 200; d += step) {
        L.marker(path.at(d / distance), {
          interactive: false,
          keyboard: false,
          icon: L.divIcon({ className: "km-pin", html: String(d / 1000), iconSize: [22, 22] }),
        }).addTo(layer);
      }
    }
  }
}

export default function TrackMap({
  rows,
  mode = "single",
  series,
  cursor,
  selection,
  compact = false,
  focusLatest = false,
  onClearSelection,
  label = "Carte des parcours GPS",
}) {
  const box = useRef(null),
    instance = useRef(null),
    fit = useRef(null);
  const [streets, setStreets] = useContext(MapPreference);
  const expandOnReturn = useRef(false);
  const canExpand = (focusLatest && rows.length > 1) || !!onClearSelection;
  const [error, setError] = useState(false);
  useEffect(() => {
    const map = L.map(box.current, {
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.2,
      maxZoom: 19,
      minZoom: 0,
      scrollWheelZoom: false,
      renderer: new RouteCanvas(),
      dragging: !compact,
      touchZoom: !compact,
      doubleClickZoom: !compact,
      boxZoom: !compact,
      keyboard: !compact,
    });
    instance.current = map;
    if (!compact) L.control.scale({ imperial: false, maxWidth: 80 }).addTo(map);
    const observer = new ResizeObserver(() => fit.current?.());
    observer.observe(box.current);
    return () => {
      observer.disconnect();
      fit.current = null;
      instance.current = null;
      map.remove();
    };
  }, [compact]);
  useEffect(() => {
    const map = instance.current;
    // useTracks conserve l’ordre antéchronologique après avoir écarté les séances sans GPS.
    // Seul le cadrage change, la carte conserve les passages de toute la période.
    const areas = rows.map((row) => L.latLngBounds(row.points));
    const all = L.latLngBounds([]);
    areas.forEach((area) => all.extend(area));
    let activeBounds;
    const frame = (bounds) => {
      activeBounds = bounds;
      map.invalidateSize();
      const narrow = map.getSize().x < 770;
      const atlas = focusLatest && !compact;
      map.fitBounds(bounds, {
        animate: false,
        paddingTopLeft: atlas ? [38, narrow ? 130 : 60] : compact ? [16, 16] : [38, 38],
        paddingBottomRight: atlas ? [60, narrow ? 68 : 110] : compact ? [16, 16] : [38, 38],
        maxZoom: 17,
      });
    };
    // La liste change de hauteur quand on quitte un parcours isolé. Le
    // ResizeObserver doit conserver le cadrage demandé par le bouton.
    fit.current = (showAll) => {
      if (showAll === undefined && activeBounds) return frame(activeBounds);
      frame(focusLatest && !showAll ? areas[0] : all);
    };
    // Quand un parcours était isolé, attendre le réaffichage des autres avant le cadrage.
    fit.current(expandOnReturn.current);
    expandOnReturn.current = false;
    if (!focusLatest || compact || areas.length < 2) return;

    // À l’échelle mondiale, un parcours entier peut mesurer moins d’un pixel.
    const locations = L.layerGroup().addTo(map);
    const showLocations = () => {
      locations.clearLayers();
      if (map.getZoom() >= 9) return;
      for (let i = areas.length - 1; i >= 0; i--) {
        const area = areas[i];
        L.circleMarker(area.getCenter(), {
          radius: i === 0 ? 8 : 6,
          color: "#032230",
          weight: 2,
          fillColor: i === 0 ? "#bafb42" : "#4cdfff",
          fillOpacity: 1,
        })
          .on("click", () => frame(area))
          .addTo(locations);
      }
    };
    showLocations();
    map.on("zoomend", showLocations);
    return () => {
      map.off("zoomend", showLocations);
      locations.remove();
    };
  }, [rows, compact, focusLatest]);
  useEffect(() => {
    const map = instance.current;
    const layer = L.layerGroup().addTo(map);
    paint(layer, rows, mode, series, selection);
    return () => {
      layer.remove();
    };
  }, [rows, mode, series, selection, compact]);
  useEffect(() => {
    if (!cursor) return;
    const pin = L.circleMarker(cursor, {
      radius: 8,
      color: "white",
      weight: 3,
      fillColor: "#0b7fff",
      fillOpacity: 1,
      interactive: false,
    }).addTo(instance.current);
    return () => {
      pin.remove();
    };
  }, [cursor, compact]);
  useEffect(() => {
    if (!streets) return;
    const map = instance.current;
    const credit = L.control.attribution({ prefix: false }).addTo(map);
    const tiles = L.tileLayer(streetURL, {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    });
    tiles.on("tileerror", () => setError(true)).addTo(map);
    return () => {
      tiles.off("tileerror");
      tiles.remove();
      credit.remove();
    };
  }, [streets, compact]);
  return (
    <div className={"geo-map" + (compact ? " compact" : "") + (mode === "single" ? " geo-light" : "")}>
      <div ref={box} className="geo-canvas" role="region" aria-label={label} />
      {!compact && (
        <>
          <div className="route-controls">
            <button
              type="button"
              aria-label="Zoom avant"
              onClick={() => instance.current.zoomIn(1, { animate: false })}
            >
              <Plus size={18} />
            </button>
            <button
              type="button"
              aria-label="Zoom arrière"
              onClick={() => instance.current.zoomOut(1, { animate: false })}
            >
              <Minus size={18} />
            </button>
            <button
              type="button"
              aria-label={focusLatest ? "Recentrer sur le dernier tracé" : "Recentrer"}
              title={focusLatest ? "Recentrer sur le dernier tracé" : "Recentrer"}
              onClick={() => fit.current(false)}
            >
              <LocateFixed size={18} />
            </button>
          </div>
          {canExpand && (
            <button
              type="button"
              className="map-overview"
              onClick={() => {
                if (!onClearSelection) return fit.current(true);
                expandOnReturn.current = true;
                onClearSelection();
              }}
            >
              <Globe2 size={16} /> Voir tous les tracés
            </button>
          )}
          <button
            type="button"
            className="tiles-switch"
            aria-label={streets ? "Masquer les rues" : "Rues · OpenStreetMap"}
            aria-pressed={streets}
            title="Afficher les rues sur les cartes de cette session transmet les zones affichées à OpenStreetMap"
            onClick={() => {
              setStreets(!streets);
              setError(false);
            }}
          >
            <Map size={14} />
            <span>{streets ? "Masquer les rues" : "Rues · OpenStreetMap"}</span>
          </button>
          {error && <small className="tile-error">Fond indisponible</small>}
        </>
      )}
    </div>
  );
}
