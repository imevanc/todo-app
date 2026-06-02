import { drizzle } from "drizzle-orm/node-postgres";
import { createPool } from "./pool.js";
import * as schema from "./schema.js";

// The long-lived pool shared by the API process (health check + Drizzle queries).
// One-shot scripts (migrate) and tests use their own pools via createPool() from
// ./pool.js so they never close this singleton.
export const pool = createPool();
export const db = drizzle(pool, { schema });
