import { useState } from "react";

// Chaque entrée de l'historique conserve ses propres critères, sans modifier le lien partagé.
export function usePageState(key, fallback) {
  const [value, setValue] = useState(() => window.history.state?.page?.[key] ?? fallback);
  const change = (next) => {
    const { history } = window;
    history.replaceState({ ...history.state, page: { ...history.state?.page, [key]: next } }, "");
    setValue(next);
  };
  return [value, change];
}
