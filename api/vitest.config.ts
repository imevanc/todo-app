import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Load api/.env.test so host-run integration tests have a DB connection without the
// caller exporting env vars by hand. Real environment variables (e.g. CI) win — we
// only fill in keys that aren't already set. Missing file is fine (CI provides them).
function loadEnvTest(): Record<string, string> {
  const env: Record<string, string> = {};
  try {
    const path = fileURLToPath(new URL(".env.test", import.meta.url));
    for (const raw of readFileSync(path, "utf8").split("\n")) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const match = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
      if (match && process.env[match[1]] === undefined) {
        env[match[1]] = match[2].replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    // No .env.test — rely on the real environment (CI sets DATABASE_URL etc.).
  }
  return env;
}

export default defineConfig({
  test: {
    environment: "node",
    // Integration tests hit a real Postgres; keep them serial and patient.
    fileParallelism: false,
    testTimeout: 15000,
    env: loadEnvTest(),
  },
});
