import { useEffect, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { reducedMotion } from "./useMotion";

export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue];
}

export function useTheme() {
  const [isDark, setIsDark] = useLocalStorage("theme_dark", false);
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);
  function toggleTheme(event) {
    const toggle = () => setIsDark(value => !value);
    if (!document.startViewTransition || reducedMotion()) return toggle();

    const button = event.currentTarget.getBoundingClientRect();
    const x = button.left + button.width / 2;
    const y = button.top + button.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const style = document.documentElement.style;
    style.setProperty("--theme-origin", x + "px " + y + "px");
    style.setProperty("--theme-radius", Math.ceil(radius) + "px");
    document.startViewTransition(() => flushSync(toggle));
  }
  return { isDark, toggleTheme };
}
