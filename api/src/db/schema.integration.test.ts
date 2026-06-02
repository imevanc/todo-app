import { afterAll, expect, test } from "vitest";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import { createPool } from "./pool.js";
import { tasks, users } from "./schema.js";

// Round-trip integration test against a real Postgres (AC #3).
// Uses its OWN dedicated pool (not the shared app singleton) so this test file
// can close its connections in afterAll without affecting other test files.
const pool = createPool();
const db = drizzle(pool, { schema: { users, tasks } });

const email = `roundtrip-${crypto.randomUUID()}@example.com`;
let userId: string | undefined;
let taskId: string | undefined;

afterAll(async () => {
  if (taskId) await db.delete(tasks).where(eq(tasks.id, taskId));
  if (userId) await db.delete(users).where(eq(users.id, userId));
  await pool.end();
});

test("inserts and reads back a user and a related task", async () => {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: "not-a-real-hash" })
    .returning();
  userId = user.id;

  expect(user.id).toMatch(/^[0-9a-f-]{36}$/i); // server-generated uuid
  expect(user.email).toBe(email);
  expect(user.createdAt).toBeInstanceOf(Date); // timestamptz default applied

  const [task] = await db
    .insert(tasks)
    .values({ userId: user.id, title: "round trip" })
    .returning();
  taskId = task.id;

  expect(task.id).toMatch(/^[0-9a-f-]{36}$/i);
  expect(task.userId).toBe(user.id); // FK relationship holds
  expect(task.title).toBe("round trip");
  expect(task.completed).toBe(false); // default
  expect(task.dueDate).toBeNull(); // nullable, undated

  const found = await db.select().from(tasks).where(eq(tasks.id, task.id));
  expect(found).toHaveLength(1);
  expect(found[0].title).toBe("round trip");
});
