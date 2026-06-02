import { defineConfig } from "drizzle-kit";

// drizzle-kit (dev-only) reads this to generate SQL migrations from the schema.
const url =
  process.env.DATABASE_URL ??
  `postgres://${process.env.POSTGRES_USER ?? "todo"}:${process.env.POSTGRES_PASSWORD ?? "todo"}@${process.env.POSTGRES_HOST ?? "localhost"}:${process.env.POSTGRES_PORT ?? 5432}/${process.env.POSTGRES_DB ?? "todo"}`;

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dbCredentials: { url },
});
