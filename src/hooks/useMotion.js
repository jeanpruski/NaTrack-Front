import { useEffect, useRef } from "react";

export const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const blocks = [
  ".team-columns > .panel", ".dashboard > .panel", ".report-chart", ".report-strip",
  ".report-cols > article", ".sport-year", ".atlas-screen", ".report-head",
  ".log-row:not(.labels)", ".ranking-list > .rank", ".report-bars", ".year-days", ".month-grid",
].join(",");

// Observer aussi les blocs ajoutés après une réponse GPS ou « Afficher la suite ».
export function useMotion(ready, page, userId) {
  const main = useRef(null);
  useEffect(() => {
    const root = main.current;
    if (!ready || !root || !window.IntersectionObserver || !root.animate) return;
    const seen = new WeakSet();
    const observer = new IntersectionObserver(entries => {
      let index = 0;
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (!target.isConnected || reducedMotion() || target.matches(":focus-within")) continue;
        const row = target.matches(".log-row, .rank");
        const delay = row ? Math.min(index++, 5) * 60 : 0;
        if (target.matches(".year-days, .report-bars, .month-grid")) {
          target.classList.add("draw-series");
        } else {
          target.animate([{ opacity: 0, translate: "0 15px" }, { opacity: 1, translate: "0 0" }],
            { duration: 400, delay, easing: "cubic-bezier(.2,.7,.25,1)", fill: "backwards" });
        }
      }
    });
    function register(node) {
      if (seen.has(node)) return;
      seen.add(node);
      observer.observe(node);
    }
    function scan(node) {
      if (node.nodeType !== 1 || node.closest(".leaflet-container")) return;
      if (node.matches(blocks)) register(node);
      node.querySelectorAll(blocks).forEach(register);
    }
    scan(root);
    const changes = new MutationObserver(records => {
      for (const record of records) {
        if (record.target.closest(".leaflet-container")) continue;
        record.removedNodes.forEach(node => {
          if (node.nodeType !== 1 || node.isConnected) return;
          observer.unobserve(node);
          node.querySelectorAll(blocks).forEach(child => observer.unobserve(child));
        });
        record.addedNodes.forEach(scan);
      }
    });
    changes.observe(root, { subtree: true, childList: true });
    return () => { observer.disconnect(); changes.disconnect(); };
  }, [ready, userId]);

  useEffect(() => {
    const root = main.current;
    if (!root || !ready || reducedMotion()) return;
    const fade = root.querySelector(".dashboard")?.animate?.([{opacity: .45}, {opacity: 1}], {duration: 210});
    return () => fade?.cancel();
  }, [page, ready]);

  useEffect(() => {
    const header = document.querySelector(".header");
    const logo = document.querySelector(".brand-backdrop img");
    if (!header || !logo) return;
    let last = window.scrollY, frame;
    function update() {
      frame = null;
      const y = Math.max(0, window.scrollY);
      const reduced = reducedMotion();
      if (y < 80 || reduced || window.innerWidth > 780) {
        header.classList.remove("nav-away");
        last = y;
      } else if (Math.abs(y - last) > 12) {
        header.classList.toggle("nav-away", y > last && y > header.offsetHeight);
        last = y;
      }
      logo.style.translate = reduced ? "" : "0 " + (-30 * Math.tanh(y / 850)) + "px";
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    preference?.addEventListener?.("change", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      preference?.removeEventListener?.("change", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [userId]);
  return main;
}
