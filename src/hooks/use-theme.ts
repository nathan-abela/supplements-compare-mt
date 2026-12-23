import { useSyncExternalStore } from "react";

const STORAGE_KEY = "theme";
const THEME_COLOR = { light: "#ffffff", dark: "#0e0f12" };

/**
 * Sets the theme before the first paint, so a dark page never flashes white.
 * A saved choice wins over the system setting.
 */
export const THEME_SCRIPT = `(()=>{const s=localStorage.getItem("${STORAGE_KEY}");const d=s?s==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);document.querySelector('meta[name="theme-color"]')?.setAttribute("content",d?"${THEME_COLOR.dark}":"${THEME_COLOR.light}")})()`;

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function isDark(): boolean {
  return document.documentElement.classList.contains("dark");
}

function setDark(dark: boolean): void {
  document.documentElement.classList.toggle("dark", dark);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", dark ? THEME_COLOR.dark : THEME_COLOR.light);
  localStorage.setItem(STORAGE_KEY, dark ? "dark" : "light");
  for (const listener of listeners) listener();
}

/** Whether the dark theme is on, and a setter that also saves the choice. Light on the server. */
export function useTheme(): [dark: boolean, setDark: (dark: boolean) => void] {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return [dark, setDark];
}
