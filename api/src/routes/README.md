# API routes — conventions

## Authentication & per-user data isolation (FR10 / NFR2)

Every route that touches a user's own data MUST:

1. **Guard it** with the shared auth preHandler:
   ```ts
   app.get("/tasks", { preHandler: [app.authenticate] }, handler);
   ```
   `app.authenticate` (see `../plugins/auth.ts`) verifies the JWT session cookie and
   either populates `request.user = { id }` or replies **401**.

2. **Scope every query to the owner** using `request.user.id`:
   ```ts
   await db.select().from(tasks).where(eq(tasks.userId, request.user.id));
   await db.update(tasks).set(...).where(and(eq(tasks.id, id), eq(tasks.userId, request.user.id)));
   ```

3. **Return 404, not 403, for a resource the user doesn't own (or that doesn't exist).**
   Never disclose that another user's row exists. A scoped `UPDATE`/`DELETE` that affects
   0 rows, or a scoped `SELECT` that returns nothing, → `reply.code(404)`.

These rules are established here in Story 2.2 (frontend guard + the `authenticate`
mechanism shipped in Story 2.1). The **task routes that consume them — and the
cross-user 404 isolation integration tests — are implemented in Epic 3** (the `tasks`
resource does not exist until then).
