import { useEffect } from "react";

export type PlumberTheme = "dark";

function applyThemeToDocument() {
  if (typeof document === "undefined") {
    return;
  }
  document.documentElement.setAttribute("data-plumber-theme", "dark");
}

export function usePlumberTheme() {
  useEffect(() => {
    applyThemeToDocument();
  }, []);

  return { theme: "dark" as const };
}
