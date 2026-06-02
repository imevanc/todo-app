const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

/** Error thrown for non-2xx responses, carrying the HTTP status. */
export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/**
 * Thin fetch wrapper: JSON in/out, always sends the session cookie
 * (`credentials: "include"`), and throws an Error carrying the server's
 * `{ error, message }` message on a non-2xx response.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  // Only advertise a JSON body when we actually send one. Setting
  // Content-Type: application/json on a body-less request (GET/DELETE) makes
  // Fastify try to parse an empty body and reject it with 400.
  const hasBody = init?.body != null;
  const res = await fetch(`${BASE_URL}${path}`, {
    credentials: "include",
    ...init,
    headers: {
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      (body && typeof body === "object" && "message" in body && typeof body.message === "string"
        ? body.message
        : null) ?? "Something went wrong. Please try again.";
    throw new ApiError(message, res.status);
  }

  return body as T;
}
