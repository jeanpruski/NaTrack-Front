import { flushSync } from "react-dom";
import { reducedMotion } from "../hooks/useMotion";

// Un seul élément partagé : la photo de la ligne choisie ou le parcours du jour.
export function pageTransition(change, source, destination, back = false) {
  const root = document.documentElement;
  if (!document.startViewTransition || reducedMotion() || root.dataset.navigation) return change();
  root.dataset.navigation = back ? "back" : "forward";
  let target;
  if (source) source.style.viewTransitionName = "detail";
  const transition = document.startViewTransition(() => {
    if (source) source.style.viewTransitionName = "";
    flushSync(change);
    if (source) {
      target = document.querySelector(destination);
      if (target) target.style.viewTransitionName = "detail";
    }
  });
  const clean = () => {
    if (target) target.style.viewTransitionName = "";
    delete root.dataset.navigation;
  };
  transition.finished.then(clean, clean);
}
