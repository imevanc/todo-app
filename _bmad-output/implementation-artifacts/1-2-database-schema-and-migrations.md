---
baseline_commit: NO_VCS
---

# Story 1.2: Database schema and migrations

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a developer,
I want the `users` and `tasks` tables defined in Drizzle with migrations,
so that persistence exists and is reproducible across environments.

## Acceptance Criteria

(From epics.md → Epic 1 · Story 1.2)

1. **Given** the Drizzle schema for `users { id, email, password_hash, created_at }` and `tasks { id, user_id, title, due_date, completed, created_at }`, **when** the api container starts, **then** migrations are applied and both tables exist with a uuid PK, the `tasks.user_id` FK, and the `idx_tasks_user_id` index.
2. **And** re-running migrations is idempotent (no error, no duplicate objects).
3. **And** a round-trip integration test inserts and reads a row against a real (test) database.

**Scope guardrail:** Schema + migrations + migrate-on-start + the round-trip integration test ONLY. NO auth logic/routes (Epic 2), NO task CRUD routes (Epic 3), NO Zod schemas in `shared` (those ship with the routes that consume them, Epics 2–3), NO Tailwind/theming (1.4), NO web unit tests / Playwright E2E / CI pipeline (Story 1.3). This story stands up the data layer and proves it round-trips.

## Tasks / Subtasks

- [x] **Task 1 — Add Drizzle + test deps to `api`** (AC: #1, #3)
  - [x] Add deps: `drizzle-orm` (^0.44 → installed 0.44.7); runtime migrator uses `drizzle-orm/node-postgres`
  - [x] Add devDeps: `drizzle-kit` (^0.31 → 0.31.10), `vitest` (^3 → 3.2.6)
  - [x] Add scripts: `db:generate`, `db:migrate`, `test` (vitest run)
- [x] **Task 2 — Drizzle schema** (AC: #1)
  - [x] `api/src/db/schema.ts` — `users`: uuid PK `gen_random_uuid()`, `email` text NOT NULL UNIQUE, `password_hash` text NOT NULL, `created_at` timestamptz default now()
  - [x] `tasks`: uuid PK, `user_id` uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, `title` varchar(280) NOT NULL, `due_date` date NULL, `completed` boolean default false, `created_at` timestamptz
  - [x] Index `idx_tasks_user_id` on `tasks(user_id)` — verified in `\d tasks`
  - [x] snake_case column names
- [x] **Task 3 — Drizzle client + config** (AC: #1)
  - [x] `api/src/db/client.ts` — ONE shared `pg` Pool (DATABASE_URL or POSTGRES_*) + `db = drizzle(pool, { schema })`
  - [x] `api/drizzle.config.ts` — postgresql, schema/out paths, env credentials
- [x] **Task 4 — Generate + wire migrations** (AC: #1, #2)
  - [x] `npm run db:generate` → `src/db/migrations/0000_low_wolfsbane.sql` (+ meta) committed
  - [x] `api/src/db/migrate.ts` — programmatic `migrate()` via `drizzle-orm/node-postgres/migrator`
  - [x] Idempotent — re-run kept ledger at 1 migration, no error (AC #2 verified)
- [x] **Task 5 — Run migrations on api container start** (AC: #1)
  - [x] `api/Dockerfile` CMD → `sh -lc "npm run db:migrate && npm run dev"`
  - [x] Verified: api logs `migrations applied` then `api listening` (db gated by `service_healthy`)
- [x] **Task 6 — Centralize the DB pool (refactor from Story 1.1)** (AC: #1)
  - [x] `api/src/server.ts` now imports shared `pool` from `./db/client.js`
  - [x] `buildApp(pool)` + `GET /health` unchanged — regression verified: `/health` → 200 against live DB
- [x] **Task 7 — Round-trip integration test** (AC: #3)
  - [x] `api/vitest.config.ts` — node env, serial, 15s timeout
  - [x] `api/src/db/schema.test.ts` — inserts user + related task, reads back, asserts uuid/defaults/FK; cleans up in afterAll
  - [x] PASSES against running Postgres (`vitest run` → 1 passed)

### Review Findings (code review 2026-06-01)

- [x] [Review][Patch] `migrationsFolder` is CWD-relative — silent no-op risk if migrate is invoked outside `api/` [api/src/db/migrate.ts] — RESOLVED: `fileURLToPath(new URL("./migrations", import.meta.url))`; verified migrate-on-start logs `migrations applied` in container
- [x] [Review][Patch] `migrate.ts` ends the shared singleton pool — fragile coupling; give migrate its own dedicated Pool [api/src/db/migrate.ts] — RESOLVED: migrate uses `createPool()` (dedicated), ends it in `finally`; shared singleton untouched
- [x] [Review][Patch] Missing/empty connection env falls back silently to confusing pg defaults — validate non-empty `DATABASE_URL` OR all `POSTGRES_*` at startup [api/src/db/client.ts] — RESOLVED: `resolvePoolConfig()` throws a clear message; verified fail-fast "Database not configured: …"
- [x] [Review][Patch] Round-trip test calls `pool.end()` on the shared singleton in `afterAll` — will break future test files sharing the pool (1.3 adds more); stop ending the singleton [api/src/db/schema.test.ts] — RESOLVED: test now uses its own `createPool()` pool/db; passes 1/1

#### Review Findings — round 2 (2026-06-01)

- [x] [Review][Patch] `POSTGRES_PORT` parsed without guard — empty string → `Number("")` = 0; non-numeric → NaN. Inconsistent with the new credential fail-fast [api/src/db/client.ts] (blind+edge, Low) — RESOLVED: guarded parse falls back to 5432; verified empty PORT → 5432
- [x] [Review][Defer] Migration failure at start → crash loop, no backoff [api/Dockerfile] — deferred: acceptable for single-replica scaffold; `depends_on: service_healthy` gates DB-up-at-boot
- [x] [Review][Defer] `title varchar(280)` has no app-level length validation [api/src/db/schema.ts] — deferred: validation lands with routes + Zod in Epic 3

## Dev Notes

### Architecture compliance (authoritative — [Source: architecture.md])
- **ORM:** Drizzle ORM stable **0.44.x** + **drizzle-kit** for migrations; PostgreSQL **17**. [Source: architecture.md#Core Architectural Decisions → Data Architecture]
- **Data model (exact)** [Source: architecture.md#Data Architecture + #Implementation Patterns]:
  - `users { id (uuid pk), email (unique), password_hash, created_at }`
  - `tasks { id (uuid pk), user_id (fk → users.id, indexed), title (varchar 280, not null), due_date (date, nullable), completed (boolean default false), created_at (timestamptz) }`
- **Naming:** tables plural snake_case (`users`, `tasks`); columns snake_case (`user_id`, `due_date`, `password_hash`, `created_at`); PK `id`; FK `user_id`; index `idx_tasks_user_id`. [Source: architecture.md#Implementation Patterns → Naming]
- **uuid generation:** use Postgres 17 built-in `gen_random_uuid()` (no pgcrypto/extension needed in PG13+). Keep it boring.
- **email uniqueness:** a plain `UNIQUE` text column is sufficient; the app lowercases email before insert in Epic 2 (do NOT add the citext extension — avoid extra surface).
- **Migrations:** `drizzle-kit generate` (authoring, dev-only) produces committed SQL; runtime applies them via the programmatic `migrate()` so the container needs only `drizzle-orm` at run time, not drizzle-kit. Run on api start, after db healthy. [Source: architecture.md#Data Architecture: "drizzle-kit generate + migrate; run on API container start"]

### Files being MODIFIED (read Story 1.1 output first — do not break it)
- `api/src/server.ts` — **current state:** constructs its own `new Pool(...)` from `DATABASE_URL`/`POSTGRES_*`, calls `buildApp(pool)`, listens on `0.0.0.0:${API_PORT}`. **Change:** import the shared `pool` from `./db/client.js`; remove the local Pool construction. **Preserve:** listen host/port, error handling, and that `buildApp(pool)` still receives a working pool.
- `api/src/app.ts` — **current state:** `buildApp(pool)` registers `GET /health` doing `pool.query("SELECT 1")` → 200 `{status:"ok"}` / 503. **Change:** none required (keep the signature; it just receives the centralized pool). **Preserve:** `/health` behavior exactly (it was verified in Story 1.1 — regression must pass).
- `api/package.json` — **current:** fastify, pg deps; `dev`/`start`/`typecheck` scripts. **Change:** add drizzle deps + db/test scripts (see Task 1). Keep `type: module`, ESM.
- `api/Dockerfile` — **current:** installs workspace deps, `WORKDIR /app/api`, `CMD ["npm","run","dev"]`. **Change:** run migrate before dev (e.g. `CMD ["sh","-lc","npm run db:migrate && npm run dev"]`).

### Story 1.1 learnings (carry forward)
- Monorepo is npm-workspaces; api is **ESM** with `"moduleResolution": "Bundler"`. Local relative imports use the `.js` extension that resolves to the `.ts` source (e.g. `server.ts` imports `./app.js`). Follow this for `./db/client.js`, `./db/schema.js` imports.
- Runtime is **tsx** (no build step in dev); `tsc --noEmit` is the typecheck gate. Node 22 in containers (local 24 also fine).
- The pg connection pattern already works: prefer `DATABASE_URL`; fall back to discrete `POSTGRES_HOST=db / PORT / USER / PASSWORD / DB`. Reuse verbatim in `db/client.ts`.
- Docker IS available in the build environment (verified in 1.1) — the dev agent can and should run `docker compose up db` (or full up) to execute the round-trip test against real Postgres.
- `.env` already exists locally (copied from `.env.example`); `DATABASE_URL=postgres://todo:...@db:5432/todo`. For host-run tests, point at `localhost` and expose the db port (the compose `db` service does not currently publish 5432 to the host — either add a temporary port mapping for host-run tests, or run the test inside the api container / via `docker compose run`).

### Latest tech (verified, June 2026)
- Drizzle ORM stable line **0.44.x** (1.0 is beta — use stable). [Source: architecture.md] drizzle-kit commands: `drizzle-kit generate` (creates SQL from schema), `drizzle-kit migrate` (applies). Programmatic apply: `import { migrate } from "drizzle-orm/node-postgres/migrator"`.
- Vitest **^3** for the node-side integration test. (This is the FIRST test runner introduced; Story 1.3 expands test infra to web + Playwright E2E + CI — do not build those here.)

### Testing standards summary
- This story's AC3 requires a real-DB round-trip test → introduce **api-side Vitest** now (first need). Keep it to the one schema round-trip test. Run it against a live Postgres (compose `db`).
- Regression: the Story 1.1 `/health` behavior must still pass after the pool refactor (Task 6). Verify with the same `curl`/inject check.
- Right-sized per NFR5: do not over-test trivial column definitions; the round-trip + a migration-idempotency check are the high-value cases.

### Project Structure Notes
- New files land under `api/src/db/` (`schema.ts`, `client.ts`, `migrate.ts`, `migrations/`) and `api/drizzle.config.ts`, `api/vitest.config.ts` — all consistent with the architecture's `api/` layout. No restructuring of Story 1.1 output beyond the `server.ts` pool refactor.
- Later stories ADD `api/src/routes/` and `api/src/plugins/` — leave room; don't create them here.

### References
- [Source: epics.md#Epic 1 · Story 1.2]
- [Source: architecture.md#Core Architectural Decisions → Data Architecture] (Drizzle, schema, migrations-on-start)
- [Source: architecture.md#Implementation Patterns → Naming] (snake_case, idx_tasks_user_id, FK)
- [Source: architecture.md#Project Structure & Boundaries] (api/src/db layout, data-access boundary)
- [Source: 1-1-scaffold-the-containerized-monorepo.md] (pool config pattern, ESM `.js` imports, Dockerfile CMD, /health regression)

## Dev Agent Record

### Agent Model Used

claude-opus-4-8 (1M context)

### Debug Log References

Verified against real Postgres 17 (Docker available in this environment):
- `npm install` → drizzle-orm 0.44.7, drizzle-kit 0.31.10, vitest 3.2.6.
- `npx tsc --noEmit` (api) → exit 0.
- `npx drizzle-kit generate` → `0000_low_wolfsbane.sql` (2 tables, 1 index, 1 fk) — SQL inspected: uuid PKs `gen_random_uuid()`, `varchar(280)`, FK ON DELETE CASCADE, `idx_tasks_user_id`, email UNIQUE, timestamptz.
- `docker compose up --build -d` → api log: `migrations applied` then `api listening`. **AC1.**
- `\dt` → `tasks`, `users` present; `\d tasks` → `tasks_pkey` PK, `idx_tasks_user_id` index, FK `tasks_user_id_users_id_fk` ON DELETE CASCADE. **AC1.**
- `curl /health` → 200 `{"status":"ok"}` (pool-refactor regression OK). 
- Re-ran `db:migrate` in container → no error; `drizzle.__drizzle_migrations` count stayed 1. **AC2 (idempotent).**
- `vitest run` (host → published 5432) → 1 passed. **AC3 (round-trip).**
- `docker compose down` → clean.

### Completion Notes List

- Implemented the full data layer: Drizzle `users`/`tasks` schema (exact architecture model + naming), shared `pg` Pool + Drizzle client, drizzle-kit config, generated/committed migration, programmatic migrator run on api container start, and a real-DB round-trip Vitest test.
- Centralized the pg Pool in `db/client.ts` and refactored `server.ts` to use it; `/health` behavior preserved (verified 200).
- **All 3 ACs verified end-to-end against real Postgres** (migrate-on-start, idempotency, round-trip).
- Scope held: no auth/task routes, no Zod-in-shared, no web tests / Playwright / CI (Story 1.3). Introduced api-side Vitest only (first need, for AC3).
- Added a `5432:5432` port mapping to the compose `db` service (dev tooling + host-run tests) — small extension to the Story 1.1 compose, justified by AC3.
- **Known dev-only advisory (not a blocker):** `npm audit` reports 6 vulns (1 critical/1 high/4 moderate) all transitive via **drizzle-kit** (devDependency) → `@esbuild-kit` → esbuild dev-server CORS advisory (GHSA-67mh-4wv8-2f99). NOT in the runtime path (the container migrates via `drizzle-orm`, not drizzle-kit). The only `npm audit fix --force` downgrades drizzle-kit to 0.18.1 (breaking, incompatible with drizzle-orm 0.44), so left as-is and flagged for the team.

### File List

- `api/src/db/schema.ts` — NEW (users, tasks tables)
- `api/src/db/client.ts` — NEW (shared pool + drizzle db)
- `api/src/db/migrate.ts` — NEW (programmatic migrator)
- `api/drizzle.config.ts` — NEW
- `api/vitest.config.ts` — NEW
- `api/src/db/schema.test.ts` — NEW (round-trip integration test)
- `api/src/db/migrations/0000_low_wolfsbane.sql` — NEW (generated)
- `api/src/db/migrations/meta/_journal.json` — NEW (generated)
- `api/src/db/migrations/meta/0000_snapshot.json` — NEW (generated)
- `api/package.json` — MODIFIED (drizzle-orm/drizzle-kit/vitest deps; db:generate/db:migrate/test scripts)
- `api/src/db/client.ts` — MODIFIED again (code-review #4: `resolvePoolConfig()` env fail-fast + `createPool()` factory; round-2: POSTGRES_PORT parse guard)
- `api/src/db/migrate.ts` — MODIFIED again (code-review #1 module-relative folder, #2 dedicated pool + finally)
- `api/src/db/schema.test.ts` — MODIFIED again (code-review #9: own pool/db)
- `api/src/server.ts` — MODIFIED (use centralized pool from db/client)
- `api/Dockerfile` — MODIFIED (run db:migrate before dev)
- `docker-compose.yml` — MODIFIED (publish db port 5432 for dev/host-run tests)
- (generated, gitignored) `node_modules/`

### Change Log

- 2026-06-01: Implemented DB schema + migrations (Story 1.2). All 7 tasks complete; all 3 ACs verified against real Postgres 17 (migrate-on-start, idempotency, round-trip test). Pool centralized; /health regression passing. Status: review. Known dev-only drizzle-kit→esbuild audit advisory documented (no safe non-breaking fix).
- 2026-06-01: Addressed code-review findings — 4 patches resolved (module-relative migrationsFolder, dedicated migrate pool, startup env validation/fail-fast, test uses own pool). Re-verified via `docker compose up --build`: migrate-on-start `migrations applied`, /health 200, env fail-fast message confirmed, round-trip test passes 1/1. Status: review. (1 dev-only audit advisory + 2 defers remain.)
- 2026-06-01: Round-2 review — resolved `POSTGRES_PORT` parse guard (Low; empty/non-numeric → 5432; verified). Re-review clean (Auditor PASS, all ACs intact). No HIGH/MEDIUM open. Status: done.
