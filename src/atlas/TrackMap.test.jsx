import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import L from "leaflet";
import { MapSettings } from "./MapView";
import TrackMap from "./TrackMap";

jest.mock("leaflet", () => {
  const leaflet = jest.requireActual("leaflet");
  const map = {
    fitBounds: jest.fn(),
    invalidateSize() {},
    getSize: () => ({ x: 400 }),
    getZoom: () => 12,
    on() {},
    off() {},
    remove() {},
  };
  return {
    ...leaflet,
    map: () => map,
    control: { scale: () => ({ addTo() {} }) },
    layerGroup: () => ({
      addTo() {
        return this;
      },
      clearLayers() {},
      remove() {},
    }),
    polyline: () => ({ addTo() {} }),
  };
});

test("le bilan et la carte cadrent le dernier tracé, le globe et la cible basculent entre les deux échelles", () => {
  const observer = global.ResizeObserver;
  global.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  try {
    const tokyo = {
      points: [
        [35.68, 139.76],
        [35.69, 139.77],
      ],
    };
    const lyon = {
      points: [
        [45.75, 4.84],
        [45.76, 4.85],
      ],
    };
    const rows = [tokyo, lyon, lyon];
    const map = (compact, items = rows, focusLatest = true) => (
      <MapSettings>
        <TrackMap rows={items} mode="routes" compact={compact} focusLatest={focusLatest} />
      </MapSettings>
    );
    const bounds = () => L.map().fitBounds.mock.calls.at(-1)[0];
    const { rerender } = render(map(true));
    expect(bounds().equals(L.latLngBounds(tokyo.points))).toBe(true);
    rerender(map(false));
    expect(bounds().contains(lyon.points[0])).toBe(false);
    fireEvent.click(screen.getByText("Voir tous les tracés"));
    expect(bounds().contains(lyon.points[0])).toBe(true);
    expect(bounds().contains(tokyo.points[1])).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Recentrer sur le dernier tracé" }));
    expect(bounds().equals(L.latLngBounds(tokyo.points))).toBe(true);
    rerender(map(false, [lyon], false));
    expect(bounds().equals(L.latLngBounds(lyon.points))).toBe(true);
    expect(screen.queryByRole("button", { name: "Voir tous les tracés" })).toBeNull();
    const clearSelection = jest.fn();
    rerender(
      <MapSettings>
        <TrackMap rows={[lyon]} mode="routes" onClearSelection={clearSelection} />
      </MapSettings>,
    );
    fireEvent.click(screen.getByText("Voir tous les tracés"));
    expect(clearSelection).toHaveBeenCalledTimes(1);
    rerender(map(false));
    expect(bounds().contains(lyon.points[0])).toBe(true);
    expect(bounds().contains(tokyo.points[1])).toBe(true);
  } finally {
    global.ResizeObserver = observer;
  }
});
