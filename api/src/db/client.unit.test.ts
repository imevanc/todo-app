import { afterEach, beforeEach, expect, test } from "vitest";
import { resolvePoolConfig } from "./pool.js";

// Pure unit tests for connection-config resolution — no database required.

const KEYS = [
  "DATABASE_URL",
  "POSTGRES_HOST",
  "POSTGRES_PORT",
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "POSTGRES_DB",
] as const;

let saved: Record<string, string | undefined>;

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
});

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

test("prefers a non-empty DATABASE_URL", () => {
  process.env.DATABASE_URL = "postgres://u:p@h:5432/d";
  expect(resolvePoolConfig()).toEqual({ connectionString: "postgres://u:p@h:5432/d" });
});

test("empty/whitespace DATABASE_URL falls through to discrete vars", () => {
  process.env.DATABASE_URL = "   ";
  process.env.POSTGRES_USER = "u";
  process.env.POSTGRES_PASSWORD = "p";
  process.env.POSTGRES_DB = "d";
  expect(resolvePoolConfig()).toMatchObject({ user: "u", database: "d", port: 5432 });
});

test("empty POSTGRES_PORT falls back to 5432", () => {
  process.env.POSTGRES_USER = "u";
  process.env.POSTGRES_PASSWORD = "p";
  process.env.POSTGRES_DB = "d";
  process.env.POSTGRES_PORT = "";
  expect(resolvePoolConfig()).toMatchObject({ port: 5432 });
});

test("non-numeric POSTGRES_PORT falls back to 5432", () => {
  process.env.POSTGRES_USER = "u";
  process.env.POSTGRES_PASSWORD = "p";
  process.env.POSTGRES_DB = "d";
  process.env.POSTGRES_PORT = "abc";
  expect(resolvePoolConfig()).toMatchObject({ port: 5432 });
});

test("throws a clear error when no usable config is present", () => {
  expect(() => resolvePoolConfig()).toThrow(/Database not configured/);
});
