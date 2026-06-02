import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getTheme, setTheme, toggleTheme } from "./theme.ts";

function stubMatchMedia(prefersDark: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: prefersDark,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("defaults to the OS preference when nothing is stored", () => {
  stubMatchMedia(true);
  expect(getTheme()).toBe("dark");
  stubMatchMedia(false);
  expect(getTheme()).toBe("light");
});

test("a stored choice wins over the OS preference", () => {
  stubMatchMedia(true); // OS prefers dark
  setTheme("light");
  expect(getTheme()).toBe("light");
});

test("toggle flips the .dark class and persists the choice", () => {
  stubMatchMedia(false); // light default
  const next = toggleTheme();
  expect(next).toBe("dark");
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(localStorage.getItem("theme")).toBe("dark");
});
