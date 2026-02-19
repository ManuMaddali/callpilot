import { useCallback, useEffect, useState } from "react";

export type PlumberTheme = "light" | "dark";

const STORAGE_KEY = "plumber_theme";

function applyThemeToDocument(theme: PlumberTheme) {
  if (typeof document === "undefined") {
    return;
  }
  if (theme === "dark") {
    document.documentElement.setAttribute("data-plumber-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-plumber-theme");
  }
}

export function usePlumberTheme() {
  // Dark is the primary aesthetic for Plumber AI marketing + auth.
  const [theme, setTheme] = useState<PlumberTheme>("dark");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const initial = stored === "light" ? "light" : "dark";
    setTheme(initial);
    applyThemeToDocument(initial);
  }, []);

  const set = useCallback((next: PlumberTheme) => {
    setTheme(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
    applyThemeToDocument(next);
  }, []);

  const toggle = useCallback(() => {
    set(theme === "dark" ? "light" : "dark");
  }, [set, theme]);

  return { theme, setTheme: set, toggleTheme: toggle };
}

