import React, { useLayoutEffect, useRef } from "react";
import { Bike, Dumbbell, Footprints, LayoutGrid } from "lucide-react";
import { filterModes, sports, types } from "../utils/appUtils";

export function SportIcon({ type, size = 20 }) {
  if (type === "bike") return <Bike size={size} aria-hidden />;
  if (type === "strength") return <Dumbbell size={size} aria-hidden />;
  if (type === "land") return <Footprints size={size} aria-hidden />;
  if (type === "all") return <LayoutGrid size={size} aria-hidden />;
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === "run" && (
        <>
          <circle cx="16" cy="4" r="1.7" fill="currentColor" stroke="none" />
          <path d="M5 10 8 7l5 1-3.5 6 5 2-1.5 5M13 8l2.5 4H20M8.5 16l-2 3H2" />
        </>
      )}
      {type === "walk" && (
        <>
          <circle cx="13.8" cy="3.7" r="1.75" fill="currentColor" stroke="none" />
          <path d="m6 13 1-4 5-2-2 7 4 3 1 4M12 7l3 4 3.5 1M9.5 15 8 19l-2 2" />
        </>
      )}
      {type === "swim" && (
        <>
          <circle cx="17.5" cy="9.4" r="1.8" fill="currentColor" stroke="none" />
          <path d="m3 14 8-5-3-3 5-2m-2 5 4 4M2 16q2.5-2 5 0t5 0 5 0 5 0M2 20q2.5-2 5 0t5 0 5 0 5 0" />
        </>
      )}
    </svg>
  );
}

export function SportSwitch({ mode, onChange, all = true, modes = all ? filterModes : types }) {
  const group = useRef(null);
  useLayoutEffect(() => {
    const node = group.current;
    const active = node.querySelector('[aria-pressed="true"]');
    if (!active || !node.closest(".filters")) return;
    function align() {
      node.style.setProperty("--sport-x", active.offsetLeft + "px");
      node.style.setProperty("--sport-width", active.offsetWidth + "px");
    }
    align();
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(align);
    observer.observe(node);
    for (const button of node.children) observer.observe(button);
    return () => observer.disconnect();
  }, [mode, modes]);
  const label = (id) => id === "land" ? "Terrestre" : sports[id]?.label || "Tout";
  return (
    <div ref={group} className="sports" role="group" aria-label="Sport">
      {modes.map((id) => (
        <button
          type="button"
          key={id}
          aria-label={label(id)}
          title={id === "land" ? "Course et marche" : id === "strength" ? "Renforcement musculaire" : undefined}
          aria-pressed={mode === id}
          onClick={() => onChange(id)}
        >
          <SportIcon type={id} size={18} />
          {id === "strength" ? (
            <>
              <span className="sport-full">Renforcement</span>
              <span className="sport-short">Renfo</span>
            </>
          ) : (
            label(id)
          )}
        </button>
      ))}
    </div>
  );
}
