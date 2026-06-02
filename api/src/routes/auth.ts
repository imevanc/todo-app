import argon2 from "argon2";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { loginSchema, registerSchema } from "@todo/shared";
import { db } from "../db/client.js";
import { users } from "../db/schema.js";
import { setAuthCookie } from "../plugins/auth.js";

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post("/auth/register", async (request, reply) => {
    const { email, password } = registerSchema.parse(request.body);

    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      return reply.code(409).send({ error: "email_taken", message: "That email is already registered." });
    }

    const passwordHash = await argon2.hash(password);
    let user;
    try {
      [user] = await db.insert(users).values({ email, passwordHash }).returning();
    } catch (err) {
      // Concurrent register of the same email loses the unique-constraint race → 409.
      if (err && typeof err === "object" && "code" in err && err.code === "23505") {
        return reply.code(409).send({ error: "email_taken", message: "That email is already registered." });
      }
      throw err;
    }

    setAuthCookie(reply, app.jwt.sign({ id: user.id }));
    return reply.code(201).send({ id: user.id, email: user.email });
  });

  app.post("/auth/login", async (request, reply) => {
    const { email, password } = loginSchema.parse(request.body);

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const ok = user ? await argon2.verify(user.passwordHash, password) : false;
    if (!user || !ok) {
      return reply.code(401).send({
        error: "invalid_credentials",
        message: "That email or password didn't work.",
      });
    }

    setAuthCookie(reply, app.jwt.sign({ id: user.id }));
    return reply.send({ id: user.id, email: user.email });
  });

  app.get("/auth/me", { preHandler: [app.authenticate] }, async (request, reply) => {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, request.user.id))
      .limit(1);
    if (!user) {
      return reply.code(401).send({ error: "unauthorized", message: "Authentication required." });
    }
    return { id: user.id, email: user.email };
  });
}
