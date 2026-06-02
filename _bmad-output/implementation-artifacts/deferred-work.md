# Deferred Work

## Deferred from: code review of stories 1.1 + 1.2 (2026-06-01)

- **Migration failure at container start → crash loop, no backoff** [api/Dockerfile, 1.2] — acceptable for a single-replica scaffold; `depends_on: service_healthy` already gates DB-up-at-boot. Revisit if scaling the api service or hardening for production: add bounded retry-with-backoff for transient connection errors, and run migrations as a one-shot job rather than on every boot.
- **`title varchar(280)` has no app-level length/trim validation** [api/src/db/schema.ts, 1.2] — friendly 400 validation lands with the task routes + shared Zod schemas in Epic 3 (FR1/FR3/NFR3).
- **No fail-fast on placeholder `JWT_SECRET`** [.env.example, 1.1] — `JWT_SECRET` is not consumed until authentication exists. Add startup validation (reject the placeholder / enforce min length) in Epic 2 (Story 2.1/2.2) where the JWT cookie is implemented.
- **`web` ships the Vite dev server as a long-running service** [web/Dockerfile, 1.1] — production web hosting (build + nginx static serve) is explicitly deferred in the architecture (hosting target = out of v1 scope). The current Docker Compose is dev-only; harden when a production/deploy story is added.

## Deferred from: code review of stories 2.1 + 2.2 (2026-06-02)

- **No rate limiting on `/auth/login` + `/auth/register`** [api, 2.1] — architecture marked rate-limiting a nice-to-have for single-user v1. Add `@fastify/rate-limit` (per-IP + per-email, with backoff/lockout) before any public or multi-user deployment.
- **Login timing oracle + register 409 email-enumeration** [api/src/routes/auth.ts, 2.1] — for a single-user personal app this is low risk and the 409 is intentional UX. If enumeration matters later: always run a dummy `argon2.verify` on the no-user branch, and/or a generic register flow.
- **No fetch timeout in the web api client** [web/src/lib/api.ts, 2.1] — a hung `/auth/me` leaves the guard rendering null (blank screen). Add an `AbortController` timeout + an error UI.
- **Error handler echoes `err.message` for thrown 4xx** [api/src/plugins/error-handler.ts, 2.1] — low (routes send explicit `{error,message}` rather than throwing raw 4xx); whitelist client-safe messages if a dependency starts throwing verbose 4xx.
- **Session revocation / logout** [2.1] — explicit PRD §10 deferral; 30-day stateless JWT has no revocation. Add logout (clearCookie) + a `tokenVersion` claim when logout/again-multi-device lands.

## Deferred from: code review round 2 of stories 1.1 + 1.2 (2026-06-01)

- **No watchdog timeout if `app.close()`/`pool.end()` hang during graceful shutdown** [api/src/server.ts, 1.1] — for a dev scaffold, Docker's SIGKILL grace period is an acceptable backstop. Add a `setTimeout(() => process.exit(1), N).unref()` watchdog if/when this runs under an orchestrator with strict drain semantics.

## Deferred from: code review of story 3.2 (2026-06-02)

- **Rapid toggle→delete `onSettled` refetch race can briefly resurrect a row** [web/src/features/tasks/useTasks.ts, 3.2] — proper fix is optimistic updates + `cancelQueries`, explicitly out of v1 scope (UX-DR8 / PRD §10). Low probability; the list reconciles on the next interaction. Land it with the optimistic-update work.
- **`WEB_ORIGIN` unset in production silently defaults to `http://localhost:5173`** [api/src/plugins/cors.ts, 3.2] — pre-existing Epic-2 design. Add fail-fast on a missing origin in production (mirror the `JWT_SECRET` prod guard) in a deployment/hardening story.
- **Overdue styling not re-evaluated across local midnight while the page stays open** [web/src/features/tasks/components/DateChip.tsx, 3.2] — would need a day-boundary timer to re-render; negligible for v1 (the calendar-day computation is correct; the chip restyles on the next render/refetch).

## Deferred from: code review of story 3.1 (2026-06-02)

- **Toggle & delete mutations have no error handling — silent failures / ghost rows under concurrency** [web/src/features/tasks/useTasks.ts, components/TaskRow.tsx, 3.1] — deferred to Story 3.2 (decision): polished error UX (optimistic + rollback) is explicitly 3.2 scope per the v1 trim. A failed toggle/delete shows the user nothing and leaves a stale row until an unrelated refetch. 3.2 should add optimistic update + rollback and at minimum an `onSettled`/`onError` invalidate so the list reconciles.
- **No CSRF token on cookie-credentialed mutating routes** [api/src/plugins/auth.ts, 3.1] — pre-existing Epic 2 auth design; `SameSite=Lax` already blocks the cookie on cross-site POST/PATCH/DELETE, so the new task routes inherit that mitigation. Add `SameSite=Strict` or a CSRF token before any multi-user / cross-origin deployment.
- **`GET /tasks` has no `LIMIT`/pagination and non-deterministic ordering** [api/src/routes/tasks.ts, 3.1] — deterministic ordering is explicitly Story 3.2 scope; pagination is out of v1 scope. Add an `ORDER BY` (3.2) and a bounded page size if task counts can grow large.
- **`apiFetch` returns `null` cast to a non-null `T` for 204 / empty-body 2xx responses** [web/src/lib/api.ts, 3.1] — pre-existing Epic 2 helper; latent only (3.1 uses 201/200 and types DELETE as `<null>`). Tighten the generic so a 204/empty body can't be handed back as a non-null type.

## Deferred from: code review of stories 1.3 + 1.4 (2026-06-01)

- **Vitest positional filters (`run unit` / `run integration`) match on full file path** [api/package.json, 1.3] — currently correct (test files live in `api/src/db/`), but a future test under a path containing "unit"/"integration" could be miscategorized (e.g. an integration test pulled into the no-DB unit job). Revisit with explicit Vitest `projects` or include/exclude globs if the test layout grows.
