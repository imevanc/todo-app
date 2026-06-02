import { useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "theme";

function osPrefersDark(): boolean {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    // localStorage can throw (private mode / disabled storage) — fall back to OS pref.
    return null;
  }
}

/** Effective theme: a persisted choice wins, otherwise the OS preference. */
export function getTheme(): Theme {
  return storedTheme() ?? (osPrefersDark() ? "dark" : "light");
}

function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

/** Persist and apply an explicit theme choice. */
export function setTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Persistence is best-effort; still apply the theme for this session.
  }
  applyTheme(theme);
}

/** Flip light↔dark, persist, and return the new theme. */
export function toggleTheme(): Theme {
  const next: Theme = getTheme() === "dark" ? "light" : "dark";
  setTheme(next);
  return next;
}

/** Apply the resolved theme on startup (call before first paint to avoid a flash). */
export function initTheme(): void {
  applyTheme(getTheme());
}

/** React hook backing the toggle control. */
export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setThemeState] = useState<Theme>(() => getTheme());
  const toggle = () => setThemeState(toggleTheme());
  return { theme, toggle };
}
