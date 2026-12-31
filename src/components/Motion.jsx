import React, { createContext, useContext, useEffect, useRef } from "react";
import { km } from "../utils/appUtils";
import { reducedMotion } from "../hooks/useMotion";

export const MotionReady = createContext(false);

// Le texte final reste dans la mise en page et accessible pendant le décompte.
export function KmTotal({ meters }) {
  const ready = useContext(MotionReady);
  const node = useRef(null);
  useEffect(() => {
    const el = node.current.querySelector("[aria-hidden]");
    if (!ready || !meters || !window.IntersectionObserver || reducedMotion()) return;
    let frame;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      function tick(now) {
        const t = Math.min(1, Math.max(0, (now - start) / 550));
        if (t >= 1 || reducedMotion()) {
          delete el.dataset.count;
          return;
        }
        el.dataset.count = km(meters * (1 - (1 - t) ** 3));
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      delete el.dataset.count;
    };
  }, [meters, ready]);
  return (
    <span className="km-total" ref={node}>
      <span>{km(meters)}</span>
      <span aria-hidden="true" />
    </span>
  );
}

export function LoadingBlocks({ label = "Chargement des séances…", compact = false }) {
  return (
    <div role="status" className={compact ? "skeleton compact" : "panel skeleton"}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: compact ? 3 : 6 }, (_, index) => (
        <div key={index} aria-hidden="true"><i /><i /><i /></div>
      ))}
    </div>
  );
}
