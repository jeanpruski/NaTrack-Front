import L from "leaflet";
import { track } from "./geometry";
import { reducedMotion } from "../hooks/useMotion";

// Le dessin temporaire suit la distance réelle. Le premier geste rend la carte
// définitive immédiatement, y compris les couleurs d’allure et les repères.
export function routeIntro(map, points, complete) {
  const path = track(points);
  const trail = path.sample(320);
  const layer = L.layerGroup().addTo(map);
  const line = L.polyline([trail[0]], {
    color: "#36f3b6", weight: 4, interactive: false,
  }).addTo(layer);
  const point = radius => L.circleMarker(trail[0], {
    radius, weight: 0, fillColor: "#c5ff49", fillOpacity: radius > 6 ? .24 : 1, interactive: false,
  }).addTo(layer);
  const halo = point(13), dot = point(5);
  const container = map.getContainer();
  const start = performance.now();
  let frame, stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    map.off("movestart", finish);
    container.removeEventListener("pointerdown", finish);
    layer.remove();
  }
  function finish() {
    if (stopped) return;
    stop();
    complete();
  }
  function draw(now) {
    const t = Math.max(0, (now - start) / 950);
    if (t >= 1 || reducedMotion()) return finish();
    const head = path.at(t);
    line.setLatLngs([...trail.slice(0, 1 + Math.floor(t * 320)), head]);
    halo.setLatLng(head);
    dot.setLatLng(head);
    frame = requestAnimationFrame(draw);
  }
  map.on("movestart", finish);
  container.addEventListener("pointerdown", finish);
  frame = requestAnimationFrame(draw);
  return stop;
}
