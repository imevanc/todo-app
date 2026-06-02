import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { fileURLToPath } from "node:url";
import { createPool } from "./pool.js";

// Applies all committed SQL migrations. Drizzle records applied migrations in
// __drizzle_migrations, so re-running is a no-op (idempotent). Runs on API
// container start, after Postgres is healthy.
async function main() {
  // Use a dedicated pool — never the app's shared singleton — so this one-shot
  // script can safely close its own connections without affecting the server.
  const pool = createPool();
  const db = drizzle(pool);
  // Resolve relative to THIS module, not process.cwd(), so migrate works from any
  // working directory (avoids silently applying zero migrations).
  const migrationsFolder = fileURLToPath(new URL("./migrations", import.meta.url));
  try {
    await migrate(db, { migrationsFolder });
    console.log("migrations applied");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("migration failed:", err);
  process.exit(1);
});
