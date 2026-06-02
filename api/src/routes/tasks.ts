import { and, asc, eq, sql } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { taskCreateSchema, taskUpdateSchema, type Task } from "@todo/shared";
import { db } from "../db/client.js";
import { tasks } from "../db/schema.js";

const idParams = z.object({ id: z.string().uuid() });

type TaskRow = typeof tasks.$inferSelect;

/** Map a DB row to the public camelCase task shape (drops userId). */
function toPublic(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    dueDate: row.dueDate,
    completed: row.completed,
    createdAt: row.createdAt.toISOString(),
  };
}

// All routes are auth-guarded and owner-scoped per api/src/routes/README.md:
// query by request.user.id; a row not owned (or missing) → 404 (never 403).
export async function taskRoutes(app: FastifyInstance): Promise<void> {
  const guard = { preHandler: [app.authenticate] };

  app.get("/tasks", guard, async (request) => {
    // Deterministic order (FR6 / UX-DR7): incomplete before completed → within each
    // group by due date ascending, undated last → ties broken by createdAt (oldest
    // first). `(due_date IS NULL) ASC` sorts dated (false) before undated (true).
    const rows = await db
      .select()
      .from(tasks)
      .where(eq(tasks.userId, request.user.id))
      .orderBy(
        asc(tasks.completed),
        asc(sql`${tasks.dueDate} is null`),
        asc(tasks.dueDate),
        asc(tasks.createdAt),
        asc(tasks.id), // total, stable order even when createdAt ties (e.g. bulk inserts)
      );
    return rows.map(toPublic);
  });

  app.post("/tasks", guard, async (request, reply) => {
    const { title, dueDate } = taskCreateSchema.parse(request.body);
    const [row] = await db
      .insert(tasks)
      .values({ userId: request.user.id, title, dueDate: dueDate ?? null })
      .returning();
    return reply.code(201).send(toPublic(row));
  });

  app.patch("/tasks/:id", guard, async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) {
      return reply.code(404).send({ error: "not_found", message: "Task not found." });
    }
    const { completed } = taskUpdateSchema.parse(request.body);
    const [row] = await db
      .update(tasks)
      .set({ completed })
      .where(and(eq(tasks.id, params.data.id), eq(tasks.userId, request.user.id)))
      .returning();
    if (!row) {
      return reply.code(404).send({ error: "not_found", message: "Task not found." });
    }
    return toPublic(row);
  });

  app.delete("/tasks/:id", guard, async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) {
      return reply.code(404).send({ error: "not_found", message: "Task not found." });
    }
    const deleted = await db
      .delete(tasks)
      .where(and(eq(tasks.id, params.data.id), eq(tasks.userId, request.user.id)))
      .returning();
    if (deleted.length === 0) {
      return reply.code(404).send({ error: "not_found", message: "Task not found." });
    }
    return reply.code(204).send();
  });
}
