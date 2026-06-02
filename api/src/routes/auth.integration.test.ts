import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "../db/client.js";
import { users } from "../db/schema.js";
import { buildApp } from "../app.js";

process.env.JWT_SECRET ??= "test-secret";

const app = buildApp(pool);
const email = `auth-${randomUUID()}@example.com`;
const password = "password123";
const cookieName = process.env.COOKIE_NAME ?? "todo_session";

beforeAll(async () => {
  await app.ready();
});

afterAll(async () => {
  await db.delete(users).where(eq(users.email, email));
  await app.close();
  await pool.end();
});

function cookieFrom(res: { cookies: Array<{ name: string; value: string }> }): string {
  const c = res.cookies.find((x) => x.name === cookieName);
  if (!c) throw new Error("session cookie not set");
  return `${c.name}=${c.value}`;
}

test("register creates a user with an argon2 hash and sets a session cookie", async () => {
  const res = await app.inject({ method: "POST", url: "/auth/register", payload: { email, password } });
  expect(res.statusCode).toBe(201);
  expect(res.json()).toMatchObject({ email });
  expect(res.cookies.some((c) => c.name === cookieName)).toBe(true);

  const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  expect(row.passwordHash).not.toBe(password); // never stored plaintext
  expect(row.passwordHash.startsWith("$argon2")).toBe(true);
});

test("duplicate email is rejected with 409", async () => {
  const res = await app.inject({ method: "POST", url: "/auth/register", payload: { email, password } });
  expect(res.statusCode).toBe(409);
});

test("invalid email and short password are rejected with 400", async () => {
  const bad = await app.inject({ method: "POST", url: "/auth/register", payload: { email: "nope", password } });
  expect(bad.statusCode).toBe(400);
  const short = await app.inject({
    method: "POST",
    url: "/auth/register",
    payload: { email: `x-${randomUUID()}@example.com`, password: "short" },
  });
  expect(short.statusCode).toBe(400);
});

test("login: wrong password → 401 generic; correct → 200 + cookie + /auth/me", async () => {
  const wrong = await app.inject({ method: "POST", url: "/auth/login", payload: { email, password: "nope-nope" } });
  expect(wrong.statusCode).toBe(401);
  expect(wrong.json()).toMatchObject({ message: "That email or password didn't work." });

  const good = await app.inject({ method: "POST", url: "/auth/login", payload: { email, password } });
  expect(good.statusCode).toBe(200);

  const me = await app.inject({ method: "GET", url: "/auth/me", headers: { cookie: cookieFrom(good) } });
  expect(me.statusCode).toBe(200);
  expect(me.json()).toMatchObject({ email });
});

test("/auth/me without a cookie → 401", async () => {
  const res = await app.inject({ method: "GET", url: "/auth/me" });
  expect(res.statusCode).toBe(401);
});
