import { fireEvent, renderHook } from "@testing-library/react";
import { useMobileNavigation, useSyncNotice } from "./useMobileNavigation";

const original = window.matchMedia;
beforeEach(() => { window.matchMedia = () => ({ matches: true }); });
afterEach(() => { window.matchMedia = original; });

test("balayage entre les onglets, hors carte, défilement horizontal et bord système", () => {
  const main = { current: document.createElement("main") };
  const select = jest.fn(), refresh = jest.fn();
  renderHook(() => useMobileNavigation(main, { enabled: true, tabs: 3, active: 1, select, refresh }));
  function drag(x, dx, dy, className = "") {
    const target = document.createElement("div");
    main.current.append(target);
    target.className = className;
    const touch = { clientX: x + dx, clientY: 100 + dy };
    fireEvent.touchStart(target, { touches: [{ clientX: x, clientY: 100 }] });
    fireEvent.touchMove(target, { touches: [touch] });
    fireEvent.touchEnd(target, { changedTouches: [touch] });
  }
  drag(15, 120, 0);
  drag(150, -110, 0, "geo-map");
  drag(150, 100, 0, "year-scroll");
  drag(150, -25, 0);
  expect(select).not.toHaveBeenCalled();
  drag(150, -110, 5);
  drag(150, 110, 5);
  expect(select.mock.calls).toEqual([[2], [0]]);
  drag(150, 0, 40);
  expect(refresh).not.toHaveBeenCalled();
  drag(150, 0, 110);
  expect(refresh).toHaveBeenCalledTimes(1);
});

test("l’arrivée Strava est signalée une fois, sans notification à la connexion", () => {
  const notify = jest.fn();
  const first = [{ id: "a", synced: true }];
  const next = [...first, { id: "b", synced: true }];
  const { rerender } = renderHook(({ id, rows }) => useSyncNotice(id, rows, notify), {
    initialProps: { id: 1, rows: first },
  });
  rerender({ id: 1, rows: [...first, { id: "manual" }] });
  expect(notify).not.toHaveBeenCalled();
  rerender({ id: 1, rows: next });
  rerender({ id: 1, rows: [...next] });
  rerender({ id: 2, rows: [{ id: "c", synced: true }] });
  expect(notify).toHaveBeenCalledTimes(1);
  expect(notify.mock.calls[0][0]("")).toMatch(/Strava/);
});
