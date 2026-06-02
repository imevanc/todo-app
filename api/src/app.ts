import Fastify, { type FastifyInstance } from "fastify";
import { Pool } from "pg";
import { registerAuth } from "./plugins/auth.js";
import { registerCors } from "./plugins/cors.js";
import { registerErrorHandler } from "./plugins/error-handler.js";
import { authRoutes } from "./routes/auth.js";
import { taskRoutes } from "./routes/tasks.js";

const HEALTH_TIMEOUT_MS = 2000;

/**
 * Build the Fastify application instance: CORS, cookie/JWT auth, a central error
 * handler, the auth routes, and the health check. Task routes arrive in Epic 3.
 */
export function buildApp(pool: Pool): FastifyInstance {
  const app = Fastify({ logger: true });

  registerErrorHandler(app);
  registerCors(app);
  registerAuth(app);
  app.register(authRoutes);
  app.register(taskRoutes);

  app.get("/health", async (_request, reply) => {
    try {
      await Promise.race([
        pool.query("SELECT 1"),
        new Promise((_resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error("health check timed out")),
            HEALTH_TIMEOUT_MS,
          );
          timer.unref();
        }),
      ]);
      return { status: "ok" };
    } catch (err) {
      app.log.error({ err }, "health check failed: database unreachable");
      return reply.code(503).send({
        error: "service_unavailable",
        message: "Database is not reachable.",
      });
    }
  });

  return app;
}
