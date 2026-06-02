---
baseline_commit: NO_VCS
---

# Story 1.3: Test harness and CI pipeline

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a developer,
I want Vitest, supertest/Fastify-inject, and Playwright wired with CI,
so that quality is built in from the first commit (NFR5).

## Acceptance Criteria

(From epics.md → Epic 1 · Story 1.3)

1. **Given** the monorepo, **when** I run the `test`, `test:api`, and `test:e2e` package scripts, **then** each runner executes at least one passing sample test: unit (Vitest), API-integration against a test DB, and a Playwright smoke test against the running app.
2. **And** a GitHub Actions workflow runs lint + unit + API-integration + E2E on every pull request.
3. **And** the workflow fails the build if any suite fails.

**Scope guardrail:** Wire the THREE test layers + lint + CI, each proving itself with **at least one** passing sample test. Do NOT expand feature coverage (that's later stories / TEA `automate`). NO auth/task routes, NO Tailwind/theming (Story 1.4), NO production deploy. Reuse the api round-trip test from Story 1.2 as the API-integration sample (re-home it as an integration test).

## Tasks / Subtasks

- [x] **Task 1 — Separate api unit vs integration tests** (AC: #1)
  - [x] Adopt a naming convention: `*.unit.test.ts` (no infra) and `*.integration.test.ts` (needs DB)
  - [x] Rename the Story 1.2 round-trip test `api/src/db/schema.test.ts` → `api/src/db/schema.integration.test.ts` (no behavior change)
  - [x] Add a pure unit test `api/src/db/client.unit.test.ts` for `resolvePoolConfig` (port fallback: empty/non-numeric → 5432; fail-fast throw when no DATABASE_URL and incomplete POSTGRES_*) — needs NO database
  - [x] api scripts: `test:unit` = `vitest run --dir src --exclude '**/*.integration.test.ts'` (or an include glob for `*.unit.test.ts`); `test:integration` = `vitest run **/*.integration.test.ts`. Keep existing `test` = `test:unit` default.
- [x] **Task 2 — web unit test (Vitest + Testing Library)** (AC: #1)
  - [x] Add web devDeps: `vitest@^3`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@vitejs/plugin-react` (already present)
  - [x] `web/vitest.config.ts` — `environment: "jsdom"`, `globals: true`, setup file
  - [x] `web/src/test-setup.ts` — import `@testing-library/jest-dom`
  - [x] `web/src/App.unit.test.tsx` — render `<App/>`, assert "todo-app" and "Coming soon" appear
  - [x] web script: `test` = `vitest run`
- [x] **Task 3 — e2e Playwright smoke test** (AC: #1)
  - [x] e2e devDep: `@playwright/test@^1.60`
  - [x] `e2e/playwright.config.ts` — `baseURL: http://localhost:${WEB_PORT:-5173}`, chromium project, no webServer (the stack is started externally via docker compose)
  - [x] `e2e/specs/smoke.spec.ts` — navigate to `/`, assert the placeholder ("todo-app" / "Coming soon") is visible; also assert `GET ${API}/health` returns 200 via Playwright's `request` fixture
  - [x] e2e script: `test` = `playwright test`; document `npx playwright install --with-deps chromium` as the one-time browser install
- [x] **Task 4 — ESLint flat config + lint script** (AC: #2)
  - [x] Root devDeps: `eslint@^9`, `@eslint/js`, `typescript-eslint@^8`
  - [x] `eslint.config.mjs` — flat config via `defineConfig` + `tseslint.configs.recommended` + `js.configs.recommended`; ignore `**/dist`, `**/node_modules`, `api/src/db/migrations`, `web/dist`
  - [x] Root script: `lint` = `eslint .`; fix any lint errors the new config surfaces in existing source
- [x] **Task 5 — Root test orchestration scripts** (AC: #1)
  - [x] Root `package.json` scripts (npm workspaces):
    - `test` → unit across web + api: `npm run test --workspace @todo/web && npm run test:unit --workspace @todo/api`
    - `test:api` → `npm run test:integration --workspace @todo/api`
    - `test:e2e` → `npm run test --workspace @todo/e2e`
    - `lint` → `eslint .`
  - [x] Verify each runs ≥1 passing test locally (api integration + e2e require the stack/DB up)
- [x] **Task 6 — GitHub Actions CI** (AC: #2, #3)
  - [x] `.github/workflows/ci.yml` — trigger `on: [pull_request]` (and push to main)
  - [x] Job `lint-and-unit`: `actions/checkout@v4`, `actions/setup-node@v4` (node 22, npm cache), `npm ci`, `npm run lint`, `npm test`
  - [x] Job `api-integration`: a `postgres:17` **service container** (env POSTGRES_USER/PASSWORD/DB, `pg_isready` health options), `npm ci`, `npm run db:migrate --workspace @todo/api` then `npm run test:api`, with `DATABASE_URL` pointing at the service
  - [x] Job `e2e`: `npm ci`, `npx playwright install --with-deps chromium`, `docker compose up --build -d` (reuses Story 1.1 compose), wait for `/health`, `npm run test:e2e`, then `docker compose down`
  - [x] AC #3: each job fails the build on non-zero exit (default). Do NOT add `npm audit` as a gating step (known dev-only drizzle-kit→esbuild advisory would falsely fail it — see Dev Notes).

### Review Findings (code review 2026-06-01)

- [x] [Review][Patch] CI "wait for API health" loop never fails on timeout — it exhausts 30 iters and exits 0 (last stmt is `sleep`), so e2e runs against a dead stack and fails confusingly [.github/workflows/ci.yml] (blind+edge, High) — RESOLVED: rewritten to set a success sentinel, `exit 1` + `docker compose logs` on timeout, 60-iter budget
- [x] [Review][Patch] e2e flakiness: Playwright has no CI retries and the wait gates only the API, not the web/Vite tier [.github/workflows/ci.yml, e2e/playwright.config.ts] (edge, Med) — RESOLVED: `retries: process.env.CI ? 2 : 0`; wait step now also curls the web port
- [x] [Review][Patch] `getByText("todo")` is a substring match — will hit strict-mode multi-match once Epic 3 adds task text [e2e/specs/smoke.spec.ts] (blind+edge, Low) — RESOLVED: `getByRole("banner").getByText("todo", { exact: true })`; verified e2e still passes
- [x] [Review][Defer] `vitest run unit`/`integration` are path-substring filters — latent miscategorization if a future test path contains "unit"/"integration" [api/package.json] — deferred: currently correct (verified); revisit if test dirs are added

## Dev Notes

### Architecture compliance (authoritative — [Source: architecture.md])
- **Test stack** [Source: architecture.md#Core Architectural Decisions → Frontend/Testing, #Implementation Patterns]:
  Vitest (unit — frontend + backend logic), Fastify inject / supertest (API integration), Playwright (E2E). Right-sized per NFR5 — "at least one" sample per layer here; feature coverage grows in later stories.
- **CI** [Source: architecture.md#Infrastructure & Deployment]: "GitHub Actions assumed — lint + Vitest + API integration + Playwright on PR." Detailed pipeline was deferred to TEA, but this story wires the working essentials.
- **No load/perf testing** (NFR6). Keep the harness minimal.

### Current state — what already exists (from Stories 1.1 & 1.2)
- **api** already has `vitest@^3` + `api/vitest.config.ts` (node env, `fileParallelism:false`, 15s timeout) + `test` script (`vitest run`) + the round-trip test `src/db/schema.test.ts` (the integration sample to re-home).
- **api** exports `createPool()` + `resolvePoolConfig()` in `src/db/client.ts` — `resolvePoolConfig` is pure and ideal for the new unit test (no DB).
- **web** is a stock Vite React-TS app (`src/App.tsx` renders "todo-app" / "Coming soon") with NO test tooling yet.
- **e2e** is a placeholder `package.json` only — no Playwright yet.
- **No ESLint** anywhere; **no CI** workflow yet.
- `docker compose up --build` brings web+api+db up healthy; db is published at `127.0.0.1:5432`; `/health` → 200; api runs `db:migrate` on start.

### Files being MODIFIED (read first; preserve behavior)
- `api/src/db/schema.test.ts` → **rename** to `schema.integration.test.ts`; content unchanged (it already uses its own `createPool()` pool — keep that).
- `api/package.json` — add `test:unit`/`test:integration` scripts; keep `test`, `db:*`, `dev` intact.
- `api/vitest.config.ts` — keep node env/serial/timeout; ensure include/exclude globs support the unit/integration split (or pass globs via the scripts).
- `web/package.json` — add test deps + `test` script; keep `dev`/`build`/`typecheck`.
- `e2e/package.json` — add `@playwright/test` + `test` script.
- root `package.json` — add `test`/`test:api`/`test:e2e`/`lint` scripts + eslint devDeps; keep `workspaces`, `dev`.

### Previous-story learnings (1.1 + 1.2)
- ESM + `moduleResolution: Bundler`; relative imports use `.js` extension resolving to `.ts`. Node 22 in containers, Node 24 local; runtime is `tsx`.
- DB test connectivity: integration tests connect via `DATABASE_URL` to `localhost:5432` (host) — in CI use the postgres **service** host. The round-trip test already uses its own dedicated pool (don't end the shared singleton).
- `resolvePoolConfig` was added with a guarded port parse + credential fail-fast — the new unit test should assert both (empty `POSTGRES_PORT` → 5432; missing creds → throws the clear message).
- **Known dev-only audit advisory:** `drizzle-kit` → `@esbuild-kit` → esbuild (GHSA-67mh-4wv8-2f99). It is a devDependency, not in the runtime path. **Do NOT** add `npm audit --audit-level=...` as a CI gate or the build will fail on this known, unfixable-without-breaking advisory. Lint + tests are the quality gates.

### Latest tech (verified via web search, June 2026)
- `@playwright/test` **1.60.0**. Browser install: `npx playwright install --with-deps chromium`. Config: `baseURL`, `projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }]`.
- ESLint **9.17+** flat config (the only format in v9); `typescript-eslint` **v8** with `defineConfig` + `tseslint.configs.recommended` (the old `config()` helper is deprecated in favor of ESLint's `defineConfig`). Config file `eslint.config.mjs`.
- `@testing-library/react` + `@testing-library/jest-dom` + `jsdom` for the web unit test; Vitest 3 `environment: "jsdom"`.
- GitHub Actions: `actions/checkout@v4`, `actions/setup-node@v4` (`node-version: 22`, `cache: npm`); PostgreSQL **service container** (`image: postgres:17`, health-check options) reachable by service hostname on 5432 from the job.

### Testing standards summary
- Each layer needs **one** green sample (AC1): web unit (`App` renders), api unit (`resolvePoolConfig`), api integration (round-trip, re-homed), e2e (smoke). Don't over-build.
- CI must actually run all four (lint + unit + api-integration + e2e) and fail on any non-zero exit (AC2/AC3).
- The e2e job depends on the running stack — reuse the Story 1.1 `docker compose` rather than Playwright's `webServer` (keeps one source of truth for how the app boots).

### Project Structure Notes
- New: `eslint.config.mjs` (root), `web/vitest.config.ts`, `web/src/test-setup.ts`, `web/src/App.unit.test.tsx`, `api/src/db/client.unit.test.ts`, `e2e/playwright.config.ts`, `e2e/specs/smoke.spec.ts`, `.github/workflows/ci.yml`.
- Renamed: `api/src/db/schema.test.ts` → `api/src/db/schema.integration.test.ts`.
- Consistent with the architecture layout (tests co-located; e2e isolated in `e2e/`). No restructuring of prior stories beyond the test rename + script additions.

### References
- [Source: epics.md#Epic 1 · Story 1.3]
- [Source: architecture.md#Core Architectural Decisions] (test stack, CI assumed)
- [Source: architecture.md#Infrastructure & Deployment] (GitHub Actions lint+unit+integration+e2e on PR)
- [Source: architecture.md#Project Structure & Boundaries] (test locations, e2e/)
- [Source: 1-1-scaffold-the-containerized-monorepo.md] (compose, /health, ports, Vite app)
- [Source: 1-2-database-schema-and-migrations.md] (Vitest config, createPool/resolvePoolConfig, DB connectivity, drizzle-kit audit advisory)

## Dev Agent Record

### Agent Model Used

claude-opus-4-8 (1M context)

### Debug Log References

Local verification (Node 24, Docker available):
- `npm install` → deps added (eslint 9, typescript-eslint 8, web vitest/jsdom/testing-library, @playwright/test 1.60).
- `npm run lint` → clean (exit 0) across the monorepo.
- `npm test` (web + api unit) → **6 passed** (web App render 1; api `resolvePoolConfig` 5).
- `npm run test:api` (integration, stack up) → **1 passed** (round-trip).
- `npx playwright install chromium` then `npm run test:e2e` (stack up) → **2 passed** (web shell renders; /health 200).
- api `tsc --noEmit` → exit 0.
- `docker compose up --build` healthy, `/health` 200; torn down after.

### Completion Notes List

- Wired all three test layers + lint + CI, each with ≥1 green sample (AC1): web unit (Vitest+jsdom+Testing-Library), api unit (pure config tests), api integration (re-homed round-trip), e2e (Playwright smoke). Lint = ESLint 9 flat config + typescript-eslint.
- GitHub Actions `ci.yml` (AC2/AC3): `lint-and-unit`, `api-integration` (postgres:17 service), `e2e` (compose + Playwright) on PR/push-main; jobs fail on non-zero exit. **Authored and every command verified locally; not executed on GitHub from this environment** (no remote).
- **Deviation from spec wording (Task 1):** used Vitest positional filename filters (`vitest run unit` / `vitest run integration`) instead of `--exclude` globs — simpler and version-stable. Same unit/integration split outcome.
- **Refactor (bug fix during impl):** the api unit test couldn't load because importing `client.ts` eagerly creates the shared pool (throws without DB env at collection time). Moved `resolvePoolConfig`/`createPool` into a new side-effect-free `api/src/db/pool.ts`; `client.ts` (shared singleton), `migrate.ts`, and the integration test now import from `pool.js`. This also fully decouples migrate/tests from the shared singleton (closes the earlier Low review note).
- **CI gotcha honored:** no `npm audit` gate — the known dev-only `drizzle-kit → esbuild` advisory (GHSA-67mh-4wv8-2f99) would otherwise false-fail the build.
- Scope held: no auth/task routes, no Tailwind/theming, no feature-coverage expansion. One sample per layer.

### File List

- `eslint.config.mjs` — NEW (flat config)
- `.github/workflows/ci.yml` — NEW (lint-and-unit / api-integration / e2e jobs)
- `api/src/db/pool.ts` — NEW (side-effect-free resolvePoolConfig + createPool)
- `api/src/db/client.unit.test.ts` — NEW (5 unit tests)
- `web/vitest.config.ts` — NEW
- `web/src/test-setup.ts` — NEW
- `web/src/App.unit.test.tsx` — NEW
- `e2e/playwright.config.ts` — NEW
- `e2e/specs/smoke.spec.ts` — NEW
- `api/src/db/schema.test.ts` → `api/src/db/schema.integration.test.ts` — RENAMED (+ import from pool.js)
- `api/src/db/client.ts` — MODIFIED (now imports createPool from pool.js; holds only the shared pool/db)
- `api/src/db/migrate.ts` — MODIFIED (import createPool from pool.js)
- `api/package.json` — MODIFIED (test/test:unit/test:integration scripts)
- `web/package.json` — MODIFIED (test deps + `test` script)
- `e2e/package.json` — MODIFIED (@playwright/test + `test` script)
- `package.json` (root) — MODIFIED (lint/test/test:api/test:e2e scripts + eslint devDeps)
- (generated, gitignored) `package-lock.json`, `node_modules/`

### Change Log

- 2026-06-01: Implemented test harness + CI (Story 1.3). 6 tasks complete; AC1 verified locally (unit 6, api-integration 1, e2e 2, lint clean), AC2/AC3 via authored GitHub Actions workflow (commands verified locally, not run on GitHub). Refactored config helpers into `db/pool.ts` to fix unit-test load + decouple the shared pool. Status: review.
- 2026-06-01: Code review — resolved 3 patches (CI wait-loop fails on timeout + dumps logs; Playwright CI retries + web-readiness wait; scoped/exact e2e brand locator). Re-verified: lint clean, web unit 4, e2e 2 pass (CI=1). 1 latent vitest-filter item deferred. Auditor clean PASS. Status: done.
