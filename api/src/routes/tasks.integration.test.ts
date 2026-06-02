import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "../db/client.js";
import { tasks, users } from "../db/schema.js";
import { buildApp } from "../app.js";
import type { Task } from "@todo/shared";

process.env.JWT_SECRET ??= "test-secret";

const app = buildApp(pool);
const cookieName = process.env.COOKIE_NAME ?? "todo_session";
const emailA = `tasks-a-${randomUUID()}@example.com`;
const emailB = `tasks-b-${randomUUID()}@example.com`;
let cookieA = "";
let cookieB = "";

async function registerUser(email: string): Promise<string> {
  const res = await app.inject({
    method: "POST",
    url: "/auth/register",
    payload: { email, password: "password123" },
  });
  const c = res.cookies.find((x) => x.name === cookieName);
  if (!c) throw new Error("no session cookie");
  return `${c.name}=${c.value}`;
}

beforeAll(async () => {
  await app.ready();
  cookieA = await registerUser(emailA);
  cookieB = await registerUser(emailB);
});

afterAll(async () => {
  await db.delete(users).where(eq(users.email, emailA));
  await db.delete(users).where(eq(users.email, emailB));
  await app.close();
  await pool.end();
});

test("create → returns camelCase task with completed:false", async () => {
  const res = await app.inject({
    method: "POST",
    url: "/tasks",
    headers: { cookie: cookieA },
    payload: { title: "Call the dentist", dueDate: "2026-06-10" },
  });
  expect(res.statusCode).toBe(201);
  const body = res.json();
  expect(body).toMatchObject({ title: "Call the dentist", dueDate: "2026-06-10", completed: false });
  expect(body.id).toMatch(/^[0-9a-f-]{36}$/i);
  expect("userId" in body).toBe(false);
});

test("empty/whitespace title → 400", async () => {
  const res = await app.inject({
    method: "POST",
    url: "/tasks",
    headers: { cookie: cookieA },
    payload: { title: "   " },
  });
  expect(res.statusCode).toBe(400);
});

test("list returns only the caller's tasks; toggle and delete work", async () => {
  const created = await app.inject({
    method: "POST",
    url: "/tasks",
    headers: { cookie: cookieA },
    payload: { title: "Buy milk" },
  });
  const id = created.json().id as string;

  const list = await app.inject({ method: "GET", url: "/tasks", headers: { cookie: cookieA } });
  expect(list.statusCode).toBe(200);
  expect((list.json() as unknown[]).length).toBeGreaterThanOrEqual(1);

  const toggled = await app.inject({
    method: "PATCH",
    url: `/tasks/${id}`,
    headers: { cookie: cookieA },
    payload: { completed: true },
  });
  expect(toggled.statusCode).toBe(200);
  expect(toggled.json().completed).toBe(true);

  const del = await app.inject({ method: "DELETE", url: `/tasks/${id}`, headers: { cookie: cookieA } });
  expect(del.statusCode).toBe(204);
});

test("GET /tasks returns the deterministic order (FR6): incomplete-before-completed, due asc, undated last, createdAt ties", async () => {
  const emailC = `tasks-order-${randomUUID()}@example.com`;
  const cookieC = await registerUser(emailC);
  const [u] = await db.select().from(users).where(eq(users.email, emailC));

  // Seed out of insertion order, with explicit createdAt so the tie-break is deterministic.
  await db.insert(tasks).values([
    { userId: u.id, title: "completed-dated", dueDate: "2026-05-01", completed: true, createdAt: new Date("2026-01-05T00:00:00Z") },
    { userId: u.id, title: "incomplete-undated", dueDate: null, createdAt: new Date("2026-01-02T00:00:00Z") },
    { userId: u.id, title: "incomplete-due-late", dueDate: "2026-06-10", createdAt: new Date("2026-01-03T00:00:00Z") },
    { userId: u.id, title: "incomplete-due-early-A", dueDate: "2026-06-05", createdAt: new Date("2026-01-01T00:00:00Z") },
    { userId: u.id, title: "incomplete-due-early-B", dueDate: "2026-06-05", createdAt: new Date("2026-01-04T00:00:00Z") },
  ]);

  const res = await app.inject({ method: "GET", url: "/tasks", headers: { cookie: cookieC } });
  expect(res.statusCode).toBe(200);
  const titles = (res.json() as Task[]).map((t) => t.title);
  expect(titles).toEqual([
    "incomplete-due-early-A", // 2026-06-05, oldest of the tie
    "incomplete-due-early-B", // 2026-06-05, newer of the tie
    "incomplete-due-late", // 2026-06-10
    "incomplete-undated", // undated sorts last within the incomplete group
    "completed-dated", // completed group always last
  ]);

  await db.delete(users).where(eq(users.email, emailC));
});

test("CORS preflight allows PATCH and DELETE (so the browser can toggle/delete)", async () => {
  const res = await app.inject({
    method: "OPTIONS",
    url: "/tasks/abc",
    headers: { origin: "http://localhost:5173", "access-control-request-method": "PATCH" },
  });
  const allow = String(res.headers["access-control-allow-methods"] ?? "");
  expect(allow).toContain("PATCH");
  expect(allow).toContain("DELETE");
});

test("cross-user isolation: B cannot read/patch/delete A's task → 404 (FR10)", async () => {
  const created = await app.inject({
    method: "POST",
    url: "/tasks",
    headers: { cookie: cookieA },
    payload: { title: "A's private task" },
  });
  const id = created.json().id as string;

  // B's list does not include A's task
  const bList = await app.inject({ method: "GET", url: "/tasks", headers: { cookie: cookieB } });
  expect((bList.json() as Array<{ id: string }>).some((t) => t.id === id)).toBe(false);

  // B cannot mutate or delete A's task
  const bPatch = await app.inject({
    method: "PATCH",
    url: `/tasks/${id}`,
    headers: { cookie: cookieB },
    payload: { completed: true },
  });
  expect(bPatch.statusCode).toBe(404);

  const bDelete = await app.inject({ method: "DELETE", url: `/tasks/${id}`, headers: { cookie: cookieB } });
  expect(bDelete.statusCode).toBe(404);

  // unauthenticated → 401
  const noAuth = await app.inject({ method: "GET", url: "/tasks" });
  expect(noAuth.statusCode).toBe(401);
});
