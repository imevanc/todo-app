import { defineConfig, devices } from "@playwright/test";

const webPort = process.env.WEB_PORT ?? "5173";

// The app stack (web + api + db) is started externally via `docker compose up`
// — there is no `webServer` here so there's a single source of truth for boot.
export default defineConfig({
  testDir: "./specs",
  timeout: 30_000,
  fullyParallel: true,
  // Retry in CI to absorb cold-start flakiness; no retries locally.
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${webPort}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
