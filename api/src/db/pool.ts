import { Pool, type PoolConfig } from "pg";

/**
 * Side-effect-free pool configuration + factory. Kept separate from `client.ts`
 * (which eagerly instantiates the shared singleton) so that importing this module
 * — e.g. from unit tests or the migrate script — never creates a connection pool
 * as a side effect.
 *
 * Resolves config from the environment, failing fast with a clear message if
 * neither a usable DATABASE_URL nor a complete POSTGRES_* set is provided.
 */
export function resolvePoolConfig(): PoolConfig {
  const url = process.env.DATABASE_URL;
  if (url && url.trim() !== "") {
    return { connectionString: url };
  }

  const { POSTGRES_HOST, POSTGRES_PORT, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB } =
    process.env;
  if (!POSTGRES_USER || !POSTGRES_PASSWORD || !POSTGRES_DB) {
    throw new Error(
      "Database not configured: set a non-empty DATABASE_URL, or all of " +
        "POSTGRES_USER, POSTGRES_PASSWORD and POSTGRES_DB.",
    );
  }
  // Guard the port parse: empty string → 0 and non-numeric → NaN both fall back
  // to the default rather than producing an invalid config.
  const parsedPort = Number(POSTGRES_PORT);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 5432;
  return {
    host: POSTGRES_HOST ?? "db",
    port,
    user: POSTGRES_USER,
    password: POSTGRES_PASSWORD,
    database: POSTGRES_DB,
  };
}

/** Create a fresh, independent pg Pool (used by one-shot scripts and tests). */
export function createPool(): Pool {
  return new Pool(resolvePoolConfig());
}
