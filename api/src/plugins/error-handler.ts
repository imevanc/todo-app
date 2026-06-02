import type { FastifyError, FastifyInstance } from "fastify";
import { ZodError } from "zod";

// Central error handler — every error leaves as the consistent { error, message }
// shape with an appropriate status code.
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((err: FastifyError, _request, reply) => {
    if (err instanceof ZodError) {
      return reply.code(400).send({
        error: "validation_error",
        message: err.issues[0]?.message ?? "Invalid input.",
      });
    }

    const status = err.statusCode ?? 500;
    if (status >= 500) {
      app.log.error({ err }, "unhandled error");
      return reply.code(500).send({ error: "internal_error", message: "Internal server error." });
    }
    return reply.code(status).send({ error: "error", message: err.message });
  });
}
