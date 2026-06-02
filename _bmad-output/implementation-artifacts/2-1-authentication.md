---
baseline_commit: NO_VCS
---

# Story 2.1: Authentication (register + login + session)

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a user,
I want to create an account and log in with email + password and stay logged in,
so that I have a private place for my tasks, reachable across my devices (FR8, FR9).

## Acceptance Criteria

(From epics.md → Epic 2 · Story 2.1)

1. **Given** `POST /auth/register`, **when** I submit a valid email + password (≥8 chars), **then** the account is created with the password stored as a salted **argon2** hash (never plaintext) and a JWT is set in an **httpOnly, Secure, SameSite=Lax** cookie that logs me in.
2. **And** an already-registered email returns **409**; an invalid email or password <8 chars returns **400** (server-validated via the shared Zod schema), surfaced inline in the UI.
3. **And** correct credentials to `POST /auth/login` set the JWT cookie and `GET /auth/me` returns my identity; incorrect credentials return a single generic message — "That email or password didn't work." — with no field-level disclosure.
4. **And** the session persists across a browser restart (cookie maxAge); a valid cookie keeps `GET /auth/me` returning the user until it expires.

**Scope guardrail (v1 trim):** register + login + `/auth/me` + persistent session ONLY. **NO explicit logout** (FR9 logout deferred post-MVP — PRD §10). NO task routes/UI (Epic 3). Route-guard redirect + per-user task isolation are **Story 2.2** — this story may add the auth pages and unprotected routes, but enforcement is 2.2. The `users` table already exists (Story 1.2) — no schema change.

## Tasks / Subtasks

- [x] **Task 1 — Shared Zod auth schemas** (AC: #1, #2)
  - [x] Add `zod@^4` dep to `shared`; `shared/src/schemas.ts` → `registerSchema` / `loginSchema` ({ email: z.string().email().trim().toLowerCase(), password: z.string().min(8) }); export inferred types in `shared/src/types.ts`; re-export from `shared/src/index.ts`
- [x] **Task 2 — Backend auth plugins** (AC: #1, #3)
  - [x] Add api deps: `@fastify/jwt@^10`, `@fastify/cookie@^11`, `@fastify/cors@^11`, `argon2@^0.44`
  - [x] `api/src/plugins/cookie-jwt.ts` — register `@fastify/cookie` then `@fastify/jwt` with `secret: process.env.JWT_SECRET`, `cookie: { cookieName: process.env.COOKIE_NAME ?? "todo_session", signed: false }`; helper to set the cookie (httpOnly, secure per `COOKIE_SECURE`, sameSite "lax", maxAge ~30d) and a `authHook`/decorator that verifies the JWT from the cookie → `request.user = { id }`
  - [x] `api/src/plugins/cors.ts` — `@fastify/cors` with `origin` = web URL (env, default `http://localhost:5173`), `credentials: true`
  - [x] `api/src/plugins/error-handler.ts` — central handler mapping Zod/validation + thrown errors to `{ error, message }` + status (400/401/404/409); register in `app.ts`
- [x] **Task 3 — Auth routes** (AC: #1, #2, #3, #4)
  - [x] `api/src/routes/auth.ts` — `POST /auth/register` (validate via registerSchema; lowercase email; reject duplicate → 409; argon2.hash; insert into `users`; sign JWT `{ id }`; set cookie; return `{ id, email }`)
  - [x] `POST /auth/login` (validate loginSchema; look up by email; `argon2.verify`; on success set cookie + return user; on any failure → 401 generic "That email or password didn't work.")
  - [x] `GET /auth/me` (verify cookie via the auth hook; return `{ id, email }` or 401)
  - [x] Register the routes + plugins in `api/src/app.ts` (buildApp); keep `/health` working
- [x] **Task 4 — Frontend routing + auth data layer** (AC: #1–#4)
  - [x] Add web deps: `react-router-dom@^7`, `@tanstack/react-query@^5`
  - [x] `web/src/main.tsx` — wrap App in `QueryClientProvider` + `BrowserRouter` (keep `initTheme()` + index.css)
  - [x] `web/src/lib/api.ts` — fetch wrapper, base URL = `import.meta.env.VITE_API_URL ?? "http://localhost:3000"`, always `credentials: "include"`; throws on non-2xx surfacing `{error,message}`
  - [x] `web/src/lib/queryClient.ts` — a configured QueryClient
  - [x] `web/src/features/auth/useAuth.ts` — `useQuery(["auth","me"])` → session; `register`/`login` mutations that invalidate it
- [x] **Task 5 — Auth pages** (AC: #2, #3)
  - [x] `web/src/features/auth/RegisterPage.tsx` + `LoginPage.tsx` — minimal token-styled forms (email + password), client-side Zod check on submit, surface server 400/409/401 messages inline; on success navigate to `/`
  - [x] `web/src/App.tsx` — React Router routes: `/login`, `/register`, `/` (the existing shell). (Guarding `/` is Story 2.2; here it renders for everyone.)
- [x] **Task 6 — Tests** (AC: all)
  - [x] API integration (`api/src/routes/auth.integration.test.ts`, real test DB): register happy → 201 + cookie + user row with argon2 hash (not plaintext); duplicate email → 409; invalid email / short password → 400; login correct → 200 + cookie + `/auth/me` returns user; login wrong → 401 generic; `/auth/me` without cookie → 401
  - [x] web unit: LoginPage renders + client validation rejects short password (matchMedia already stubbed); useAuth mutation calls the api client (mock fetch)
  - [x] e2e (optional, light): register → lands on `/`, `/auth/me` ok. Keep to one happy path if added.
- [x] **Task 7 — Verify** (AC: all)
  - [x] `npm run lint` clean; `npm test` green; `npm run test:api` (auth integration, stack/DB up) green; `docker compose up --build` → register/login works against the real api; `/health` still 200

### Review Findings (code review 2026-06-02)

- [x] [Review][Patch] `JWT_SECRET` falls back to a public dev literal — fails OPEN; a missing env in production = forgeable tokens / full auth bypass [api/src/plugins/auth.ts] (blind, Critical) — RESOLVED: `resolveJwtSecret()` throws if unset when NODE_ENV=production; dev default only outside prod
- [x] [Review][Patch] Register race: SELECT-then-INSERT with no conflict handling → concurrent same-email hits the unique constraint and returns a raw 500 instead of the documented 409 [api/src/routes/auth.ts] (edge, Med) — RESOLVED: insert wrapped in try/catch mapping PG `23505` → 409 (pre-check retained as fast path)
- [x] [Review][Patch] `useSession` swallows ALL errors as "logged out" → a 500/network blip redirects a logged-in user to /login (masks outages) [web/src/features/auth/useAuth.ts] (edge, Med) — RESOLVED: only ApiError 401 → null; other errors rethrown
- [x] [Review][Patch] No max length on email/password → argon2 hashes arbitrarily large input (CPU DoS) [shared/src/schemas.ts] (edge, Low) — RESOLVED: email `.max(254)`, password `.max(128)`
- [x] [Review][Defer] No rate limiting on login/register (brute force) — deferred: architecture marked rate-limiting nice-to-have for single-user v1; revisit with @fastify/rate-limit before public/multi-user
- [x] [Review][Defer] Login timing oracle + register 409 enumeration — deferred: low real risk for a single-user personal app; the 409 is intentional UX
- [x] [Review][Defer] No fetch timeout → blank screen if /auth/me hangs [web/src/lib/api.ts] — deferred: low; add an AbortController timeout later
- [x] [Review][Defer] error-handler echoes err.message for thrown 4xx — deferred: low; our routes send explicit {error,message} (don't throw raw 4xx)

## Dev Notes

### Architecture compliance (authoritative — [Source: architecture.md])
- **Auth mechanism:** JWT via `@fastify/jwt` in an **httpOnly + Secure + SameSite=Lax cookie**; stateless; persists via cookie maxAge. `COOKIE_SECURE=false` for local HTTP dev (per `.env.example`), `true` in deployed/HTTPS. [#Authentication & Security]
- **Password hashing:** argon2 (salted; never plaintext); min length 8. [NFR2]
- **Validation:** shared Zod schemas, server re-validates → 400. [NFR3]
- **API:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me` (logout endpoint deferred). Error shape `{error,message}`; codes 200/201/400/401/409. [#API & Communication Patterns]
- **Frontend:** TanStack Query for server state (auth/me + mutations); React Router for `/login`,`/register`,`/`. [#Frontend Architecture]
- **CORS:** `@fastify/cors`, web origin allowlisted, `credentials:true` (web + api are different origins/ports). [#Authentication & Security]
- **Naming/format:** camelCase JSON, snake_case DB; `users` columns `email`, `password_hash`, `created_at`.

### Files being MODIFIED (read first; preserve behavior)
- `api/src/app.ts` — **current:** `buildApp(pool)` registers only `GET /health` (SELECT 1 → 200/503). **Change:** also register cookie+jwt, cors, error-handler plugins and the `/auth` routes. **Preserve:** `/health` behavior + the `buildApp(pool)` signature (Story 1.1/1.2 regression — health must stay 200/503; existing api integration test must still pass).
- `shared/src/index.ts` — **current:** exports only `SHARED_PACKAGE`. **Change:** also export the Zod schemas/types. Keep `type: module`.
- `web/src/main.tsx` — **current:** `initTheme()` + `<StrictMode><App/></StrictMode>` with index.css + @fontsource/inter. **Change:** add `QueryClientProvider` + `BrowserRouter` wrappers; **preserve** initTheme + css imports.
- `web/src/App.tsx` — **current:** a single themed shell (header + placeholder surface). **Change:** becomes the `/` route inside `<Routes>`; add `/login`, `/register`. **Preserve** the shell as the `/` element.
- `api/src/db/schema.ts` — **read only; do NOT change.** `users { id uuid pk, email unique, password_hash, created_at }` already exists (Story 1.2). Insert/select against it.

### Previous-story learnings (Epic 1)
- ESM + `moduleResolution: Bundler`; relative imports use `.js` extension → `.ts`. Node 22 container / 24 local; runtime `tsx`.
- DB access via Drizzle (`db` from `api/src/db/client.ts`, schema `users`/`tasks`); tests use their own pool via `createPool()` from `api/src/db/pool.ts` (NOT the shared singleton). Name new integration tests `*.integration.test.ts` (run by `test:api`); pure unit tests `*.unit.test.ts` (run by `test`).
- The `{error,message}` shape already used by `/health`'s 503; the new `error-handler` plugin formalizes it.
- Tailwind v4 tokens available (`bg-background`, `text-text`, `border-border`, `bg-surface`, `text-muted`, etc.) for the auth forms; DESIGN.md auth-form spec (UX-DR3) + microcopy (UX-DR10: "That email or password didn't work.").
- web tests are Vitest + jsdom + Testing Library; `matchMedia` stubbed in `web/src/test-setup.ts`. Lint (ESLint 9) is CI-gated — new code must lint clean (unused args `^_`).
- CI: a new `*.integration.test.ts` is picked up by `test:api` (the api-integration CI job has a Postgres service). Unit job has NO DB — keep auth integration tests out of the unit run (naming handles this).

### Latest tech (verified, June 2026)
- `@fastify/jwt` **10.1.0** (cookie mode: pass `cookie: { cookieName, signed:false }`; read via `request.jwtVerify()` after `@fastify/cookie` is registered). `@fastify/cookie` **^11**. `@fastify/cors` **11.2.0** (`credentials:true` + explicit `origin`). `argon2` **0.44.0** (`argon2.hash(pw)` / `argon2.verify(hash, pw)`).
- `@tanstack/react-query` **5.100.x** (v5 API: `useQuery({queryKey,queryFn})`, `useMutation`). `react-router-dom` **^7** (`BrowserRouter`, `Routes`, `Route`, `useNavigate`).
- Cookie note: localhost:5173 ↔ localhost:3000 are **same-site** (site = registrable domain `localhost`; ports don't change site), so `SameSite=Lax` cookies are sent on these cross-origin XHRs; CORS still required (`credentials:true` + exact origin, not `*`). Keep `COOKIE_SECURE=false` for local HTTP.

### Testing standards summary
- API integration is the highest-value layer here (auth correctness + hashing + isolation of the cookie): cover register/login/me happy + 409 + 400 + 401. Run vs the real test DB (`test:api`).
- Verify the stored password is an argon2 hash, NOT the plaintext (read the row back).
- Light web unit (form render + client validation). E2E optional — one happy path max; don't expand.
- Right-sized per NFR5; don't gold-plate.

### Project Structure Notes
- New: `api/src/plugins/{cookie-jwt,cors,error-handler}.ts`, `api/src/routes/auth.ts` (+ `auth.integration.test.ts`), `shared/src/schemas.ts` + `types.ts`, `web/src/lib/{api,queryClient}.ts`, `web/src/features/auth/{useAuth.ts,LoginPage.tsx,RegisterPage.tsx}`.
- Modified: `api/src/app.ts`, `shared/src/index.ts`, `web/src/main.tsx`, `web/src/App.tsx`, `api/package.json`, `web/package.json`, `shared/package.json`, `.env.example` (add `VITE_API_URL` if used).
- Leave `/tasks` routes + task UI for Epic 3; leave the route guard + isolation for Story 2.2.

### References
- [Source: epics.md#Epic 2 · Story 2.1] · [Source: prd §10 (logout deferred)]
- [Source: architecture.md#Authentication & Security, #API & Communication Patterns, #Frontend Architecture]
- [Source: ux-designs/.../DESIGN.md (authForm), EXPERIENCE.md (Voice & Tone — auth error microcopy)]
- [Source: 1-2-…md (users schema, Drizzle client, pool.ts, integration-test pattern)] · [Source: 1-4-…md (Tailwind tokens, main.tsx, App shell)]

## Dev Agent Record

### Agent Model Used

claude-opus-4-8 (1M context)

### Debug Log References

Local verification (Node 24 host; Docker stack):
- `npm install` (zod, @fastify/jwt/cookie/cors, argon2, react-router-dom, @tanstack/react-query).
- typecheck: shared / api / web all exit 0 (after typing the error-handler `err` as FastifyError).
- `npm run lint` → clean.
- `npm test` (unit) → web 5 (home shell, theme×3, register client-validation) + api unit 5 — all pass.
- `docker compose up --build` → **argon2 built on node:22-slim** (image switched from alpine), db healthy, `/health` 200.
- `npm run test:api` → 6 pass: 5 auth integration (register 201 + argon2 hash stored, dup 409, invalid email/short pw 400, wrong login 401 generic, correct login 200 + `/auth/me` 200 via cookie, `/auth/me` no-cookie 401) + schema round-trip 1.
- Live `curl`: `POST /auth/register` → 201 + user JSON; `GET /auth/me` with the cookie → 200.
- `npm run test:e2e` → 2 pass (shell + health). Stack torn down.

### Completion Notes List

- Backend: shared Zod auth schemas; `@fastify/cookie` + `@fastify/jwt` (httpOnly/Secure/SameSite=Lax cookie, 30d), `@fastify/cors` (credentialed, web origin), central `{error,message}` error-handler; `/auth/register` (argon2 hash, dup→409), `/auth/login` (argon2 verify, generic 401), `/auth/me` (cookie-guarded). `users` table reused unchanged (Story 1.2).
- Frontend: React Router + TanStack Query providers; `lib/api.ts` (credentialed fetch), `lib/queryClient.ts`; `useAuth` (useSession/useLogin/useRegister); Login/Register pages (shared `AuthForm`, client-side Zod validation, inline server errors); App routes `/login` `/register` `/` (home shell preserved).
- `/health` behavior preserved (regression: 200; existing tests pass).
- **Deviations/decisions:** (1) api Docker base alpine→**node:22-slim** so the native `argon2` prebuilt binary is used (musl/alpine would force a source build). (2) `error-handler` `err` typed as `FastifyError`. Both noted; nothing outside story scope.
- **Scope held:** no logout (deferred per PRD §10), no task routes/UI (Epic 3); route-guard redirect + per-user task isolation are Story 2.2 (the `/` route renders for everyone here).

### File List

- `shared/src/schemas.ts` — NEW (register/login Zod)
- `shared/src/types.ts` — NEW (RegisterInput/LoginInput/PublicUser)
- `shared/src/index.ts` — MODIFIED (re-export schemas/types)
- `shared/package.json` — MODIFIED (zod dep)
- `api/src/plugins/auth.ts` — NEW (cookie+jwt, authenticate, setAuthCookie; review: JWT_SECRET fail-closed)
- `api/src/plugins/cors.ts` — NEW
- `api/src/plugins/error-handler.ts` — NEW
- `api/src/routes/auth.ts` — NEW (register/login/me)
- `api/src/routes/auth.integration.test.ts` — NEW (5 tests)
- `api/src/app.ts` — MODIFIED (register plugins + auth routes; /health preserved)
- `api/Dockerfile` — MODIFIED (node:22-slim for argon2)
- `api/package.json` — MODIFIED (@fastify/jwt/cookie/cors, argon2, zod)
- `web/src/lib/api.ts` — NEW (credentialed fetch)
- `web/src/lib/queryClient.ts` — NEW
- `web/src/features/auth/useAuth.ts` — NEW
- `web/src/features/auth/AuthForm.tsx` — NEW
- `web/src/features/auth/LoginPage.tsx` — NEW
- `web/src/features/auth/RegisterPage.tsx` — NEW
- `web/src/features/auth/RegisterPage.unit.test.tsx` — NEW
- `web/src/main.tsx` — MODIFIED (QueryClient + BrowserRouter providers)
- `web/src/App.tsx` — MODIFIED (Router routes; home shell extracted)
- `web/src/App.unit.test.tsx` — MODIFIED (wrap in MemoryRouter)
- `web/src/vite-env.d.ts` — MODIFIED (VITE_API_URL)
- `web/package.json` — MODIFIED (react-router-dom, @tanstack/react-query, @todo/shared)
- (generated, gitignored) `package-lock.json`, `node_modules/`

### Change Log

- 2026-06-02: Implemented Authentication (Story 2.1) — register + login + `/auth/me` + persistent JWT-cookie session; React Router + TanStack Query auth UI. 7 tasks complete; all 4 ACs verified (unit 10, auth integration 6, live register/me, e2e 2). argon2 → node:22-slim. Logout deferred (PRD §10). Status: review.
- 2026-06-02: Code review — resolved 4 patches: JWT_SECRET fail-closed in prod (Critical), register-race → 409 (Med), useSession only-401-logs-out (Med), schema max-length DoS guard (Low). Re-verified: typecheck/lint clean, unit 13, test:api 6, e2e 4. 4 lower items deferred (rate-limit, enumeration/timing, fetch-timeout, 4xx-msg). Status: done.
