import cors from "@fastify/cors";
import type { FastifyInstance } from "fastify";

// The web SPA is a different origin (port) than the API, so credentialed CORS is
// required for the session cookie to flow. Origin must be explicit (not "*") when
// credentials are enabled.
export function registerCors(app: FastifyInstance): void {
  app.register(cors, {
    origin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
    credentials: true,
    // @fastify/cors defaults to GET,HEAD,POST — without this, the browser's
    // preflight blocks the task PATCH (toggle) and DELETE. List them explicitly
    // (keep HEAD/OPTIONS so we don't narrow the default safe methods).
    methods: ["GET", "HEAD", "OPTIONS", "POST", "PATCH", "DELETE"],
  });
}
