import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

const COOKIE_NAME = process.env.COOKIE_NAME ?? "todo_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

// JWT carries the user id; available as request.user after jwtVerify().
declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { id: string };
    user: { id: string };
  }
}
declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

/** Resolve the JWT signing secret — fail closed in production, never use the dev default there. */
function resolveJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length > 0) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production.");
  }
  return "dev-only-insecure-secret-change-me";
}

/** Register cookie + JWT support and an `authenticate` preHandler. */
export function registerAuth(app: FastifyInstance): void {
  app.register(cookie);
  app.register(jwt, {
    secret: resolveJwtSecret(),
    cookie: { cookieName: COOKIE_NAME, signed: false },
  });

  app.decorate("authenticate", async function (request: FastifyRequest, reply: FastifyReply) {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "unauthorized", message: "Authentication required." });
    }
  });
}

/** Set the session cookie (httpOnly, Secure per env, SameSite=Lax). */
export function setAuthCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}
