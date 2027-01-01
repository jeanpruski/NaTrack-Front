import L from "leaflet";
import { routeIntro } from "./routeIntro";

jest.mock("leaflet", () => ({ layerGroup: jest.fn(), circleMarker: jest.fn(), polyline: jest.fn() }));

beforeEach(() => {
  const shape = () => ({
    addTo() { return this; },
    setLatLng: jest.fn(), setLatLngs: jest.fn(), remove: jest.fn(),
  });
  L.layerGroup.mockImplementation(shape);
  L.circleMarker.mockImplementation(shape);
  L.polyline.mockImplementation(shape);
});

test("le premier geste termine le tracé et le nettoyage annule les dessins en attente", () => {
  const element = document.createElement("div");
  const map = { getContainer: () => element, on: jest.fn(), off: jest.fn() };
  const points = [[45, 4], [45.01, 4.01]];
  const complete = jest.fn();
  const cancel = routeIntro(map, points, complete, "#ff963d");
  expect(L.polyline.mock.calls[0][1].color).toBe("#ff963d");
  element.dispatchEvent(new Event("pointerdown"));
  element.dispatchEvent(new Event("pointerdown"));
  cancel();
  expect(complete).toHaveBeenCalledTimes(1);
  expect(L.layerGroup.mock.results[0].value.remove).toHaveBeenCalledTimes(1);
  const close = routeIntro(map, points, complete, "#ff963d");
  close();
  element.dispatchEvent(new Event("pointerdown"));
  expect(complete).toHaveBeenCalledTimes(1);
});
