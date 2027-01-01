import React, { useContext, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Globe2, LocateFixed, Map, Minus, Plus } from "lucide-react";
import { PlaceLabels, MapPreference } from "./MapView";
import { routeIntro } from "./routeIntro";
import { reducedMotion } from "../hooks/useMotion";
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

function paint(layer, rows, mode, series, selection, portions, accent, lineColor) {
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
  if (mode === "places") return;
  if (mode === "discover") {
    stroke(rows[0].points, "#001829", 10);
    stroke(rows[0].points, "#129fff", 5);
    for (const part of portions) {
      stroke(part.points, "#bafb42", 15, 0.17);
      stroke(part.points, "#bafb42", 7);
      dot(part.points[0], "#162e33", 4);
      dot(part.points.at(-1), "#162e33", 4);
    }
  } else if (mode === "city") {
    rows.forEach((row, i) => stroke(row.points, i % 2 ? "#4cdfff" : "#1af5ae", 3.25, 0.85));
    if (accent) {
      L.circle(accent, {
        radius: 300,
        color: "#053044",
        weight: 2,
        fillColor: "#acff31",
        fillOpacity: 0.35,
        interactive: false,
      }).addTo(layer);
    }
  } else if (mode === "heat") {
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
    stroke(points, mode === "compare" ? "#4bdcff" : lineColor, 3.8);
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
  lineColor = "#04dbad",
  series,
  cursor,
  selection,
  compact = false,
  focusLatest = false,
  onClearSelection,
  markers,
  portions,
  accent,
  zoomArea,
  label = "Carte des parcours GPS",
}) {
  const box = useRef(null),
    instance = useRef(null),
    fit = useRef(null);
  const labels = useContext(PlaceLabels)?.labels;
  const [streets, setStreets] = useContext(MapPreference);
  const lastFrame = useRef(null);
  const completed = useRef(null);
  const [drawing, setDrawing] = useState(false);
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
      lastFrame.current = null;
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
      const bubbleMap = mode === "places";
      const extra = bubbleMap || mode === "discover";
      const move = !compact && lastFrame.current && !lastFrame.current.equals(bounds) && !reducedMotion();
      lastFrame.current = bounds;
      map.fitBounds(bounds, {
        animate: !!move,
        duration: 0.35,
        paddingTopLeft: atlas
          ? [38, narrow ? 130 : 60]
          : compact
            ? [16, 16]
            : extra
              ? [narrow ? 44 : 78, mode === "discover" ? 110 : 84]
              : mode === "city" ? [28, 62] : [38, 38],
        paddingBottomRight: atlas
          ? [60, narrow ? 68 : 110]
          : compact
            ? [16, 16]
            : extra
              ? [narrow ? 78 : 94, mode === "discover" ? 114 : 101]
              : mode === "city" ? [46, narrow ? 150 : 110] : [38, 38],
        maxZoom: mode === "places" ? 10 : 17,
      });
    };
    // La liste change de hauteur quand on quitte un parcours isolé. Le
    // ResizeObserver doit conserver le cadrage demandé par le bouton.
    fit.current = (showAll) => {
      if (showAll === undefined && activeBounds) return frame(activeBounds);
      frame(
        zoomArea && showAll === undefined
          ? L.latLngBounds(zoomArea)
          : focusLatest && !showAll
            ? areas[0]
            : all,
      );
    };
    // Quand un parcours était isolé, attendre le réaffichage des autres avant le cadrage.
    fit.current(expandOnReturn.current || undefined);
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
  }, [rows, compact, focusLatest, mode, zoomArea]);
  useEffect(() => {
    if (!markers) return;
    const map = instance.current,
      layer = L.layerGroup().addTo(map);
    const pins = markers.map((item) => {
      const box = document.createElement("span");
      const bubble = document.createElement("b");
      const caption = document.createElement("span");
      bubble.textContent = item.value;
      caption.textContent = item.label || "";
      box.append(bubble, caption);
      const size = item.size || 32;
      const pin = L.marker(item.point, {
        title: item.title,
        alt: item.title,
        icon: L.divIcon({
          className: item.callout ? "atlas-callout" : "atlas-pin" + (item.active ? " on" : ""),
          html: box,
          iconSize: [size, size],
        }),
        zIndexOffset: item.active ? 1000 : 0,
      }).on("click", item.action);
      return { pin, item, size, caption };
    });
    const layout = () => {
      const used = [];
      const positions = pins.map(({ item }) => map.latLngToContainerPoint(item.point));
      for (const [index, { pin, item, size, caption }] of pins.entries()) {
        const point = positions[index];
        const hidden =
          (item.callout && map.getZoom() < 10) ||
          used.some((p) => p.distanceTo(point) < (map.getSize().x < 480 ? size * 0.82 + 7 : size + 20));
        if (hidden) layer.removeLayer(pin);
        else {
          used.push(point);
          if (mode === "places") {
            const below = positions.some(
              (p) => p.y > point.y && p.y - point.y < size + 42 && Math.abs(p.x - point.x) < 65,
            );
            caption.className = below ? (point.x > map.getSize().x / 2 ? "label-left" : "label-right") : "";
          }
          if (!layer.hasLayer(pin)) layer.addLayer(pin);
        }
      }
    };
    layout();
    map.on("zoomend", layout);
    return () => {
      map.off("zoomend", layout);
      layer.remove();
    };
  }, [markers, mode, compact]);
  useEffect(() => {
    if (!labels || streets || mode === "single") return;
    const map = instance.current,
      layer = L.layerGroup().addTo(map);
    const pane = map.getPane("localNames") || map.createPane("localNames");
    pane.style.zIndex = 310;
    pane.style.pointerEvents = "none";
    const show = () => {
      layer.clearLayers();
      const box = map.getBounds();
      const used = (markers || []).map((m) => map.latLngToContainerPoint(m.point));
      const size = map.getSize();
      for (const town of labels(
        [box.getSouth(), box.getWest(), box.getNorth(), box.getEast()],
        map.getZoom(),
      )) {
        const point = map.latLngToContainerPoint(town.point);
        if (point.x < 55 || point.x > size.x - 55 || point.y < 32 || point.y > size.y - 32) continue;
        if (used.some((p) => Math.abs(p.x - point.x) < 128 && Math.abs(p.y - point.y) < 55)) continue;
        used.push(point);
        const caption = document.createElement("span");
        caption.textContent = town.name;
        const icon = L.divIcon({ className: "atlas-offline-label", html: caption, iconSize: [120, 20] });
        L.marker(town.point, { pane: "localNames", icon, interactive: false, keyboard: false }).addTo(layer);
      }
    };
    show();
    map.on("moveend", show);
    return () => {
      map.off("moveend", show);
      layer.remove();
    };
  }, [labels, mode, markers, streets, compact]);
  const world = mode === "places" && !streets;
  useEffect(() => {
    if (!world) return;
    const ctrl = new AbortController();
    let layer;
    fetch("/atlas/world-v1.json", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((shapes) => {
        if (ctrl.signal.aborted) return;
        layer = L.polygon(
          shapes.map((ring) => [ring]),
          { color: "#598892", weight: 1.1, fillColor: "#197563", fillOpacity: 0.24, interactive: false },
        ).addTo(instance.current);
      })
      .catch(() => {});
    return () => {
      ctrl.abort();
      layer?.remove();
    };
  }, [world, compact]);
  useEffect(() => {
    const map = instance.current;
    const layer = L.layerGroup().addTo(map);
    const render = () => paint(layer, rows, mode, series, selection, portions, accent, lineColor);
    let cancel;
    if (mode === "single" && !compact && !series && !reducedMotion() && completed.current !== rows[0].id) {
      setDrawing(true);
      cancel = routeIntro(map, rows[0].points, () => {
        completed.current = rows[0].id;
        render();
        setDrawing(false);
      }, lineColor);
    } else {
      if (mode === "single") completed.current = rows[0].id;
      setDrawing(false);
      render();
    }
    return () => {
      cancel?.();
      layer.remove();
    };
  }, [rows, mode, series, selection, compact, portions, accent, lineColor]);
  const movingPin = useRef(null);
  useEffect(() => {
    if (!cursor || drawing) {
      movingPin.current?.remove();
      movingPin.current = null;
      return;
    }
    if (movingPin.current && instance.current.hasLayer(movingPin.current)) {
      movingPin.current.setLatLng(cursor);
      return;
    }
    movingPin.current = L.circleMarker(cursor, {
      radius: 8,
      color: "white",
      weight: 3,
      fillColor: "#0b7fff",
      fillOpacity: 1,
      interactive: false,
    }).addTo(instance.current);
  }, [cursor, compact, drawing]);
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
    <div className={compact ? "geo-map compact" : "geo-map"}>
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
            title={mode === "city" ? "Afficher les rues de cette ville transmet la zone affichée à OpenStreetMap" : "Afficher les rues sur les cartes de cette session transmet les zones affichées à OpenStreetMap"}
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
