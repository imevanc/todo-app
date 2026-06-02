---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8]
lastStep: 8
status: 'complete'
completedAt: '2026-06-01'
inputDocuments:
  - _bmad-output/planning-artifacts/prds/prd-todo-app-2026-06-01/prd.md
  - _bmad-output/planning-artifacts/prds/prd-todo-app-2026-06-01/addendum.md
  - _bmad-output/planning-artifacts/ux-designs/ux-todo-app-2026-06-01/DESIGN.md
  - _bmad-output/planning-artifacts/ux-designs/ux-todo-app-2026-06-01/EXPERIENCE.md
workflowType: 'architecture'
project_name: 'todo-app'
user_name: 'Evan'
date: '2026-06-01'
userConstraints:
  - 'Containerize with Docker Compose (frontend + backend + db orchestrated locally)'
  - 'Local database (data stays local, not a managed cloud service)'
openDecisions:
  - 'DB engine: SQLite (file in volume, per PRD addendum) vs Postgres container — resolve in decisions step'
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**
10 FRs in two groups. Task Management (FR1–FR7): create with validated title
(non-empty, ≤280 chars), set/amend/clear due date (past dates allowed), toggle
complete, delete-with-confirmation, deterministic ordering, and failure handling
with input retention. Identity & Access (FR8–FR10): email+password registration
(duplicate-rejected), login/logout with persistent session, and strict per-user
data isolation (401 unauth, 404 cross-user/nonexistent). Architecturally: one
auth boundary wrapping a small CRUD surface over a single Task resource.

**Non-Functional Requirements:**
- Durability (NFR1): server-side persistence; data survives sessions/devices.
- Data isolation & credential security (NFR2): per-user scoping on every task
  op; salted password hashing; HTTPS.
- Input validation (NFR3): server-side, reject invalid with 400.
- Error transparency (NFR4): clear messages, no silent loss, input retained;
  no offline queue.
- Quality/QA-throughout (NFR5): ATDD; API/integration tests highest ROI.
- Simplicity (NFR6): scale & performance are explicit non-goals.

**Scale & Complexity:**
- Primary domain: full-stack web (SPA + REST API + local DB)
- Complexity level: low (by design)
- Estimated architectural components: ~4 (SPA frontend, Fastify API, auth/session,
  DB) orchestrated via Docker Compose

### Technical Constraints & Dependencies

- Web SPA frontend; Fastify (Node) backend; local database (engine TBD:
  SQLite-in-volume vs Postgres container).
- Containerized with Docker Compose (frontend + backend + db).
- REST contract (from PRD addendum): GET/POST /tasks, PATCH /tasks/:id,
  DELETE /tasks/:id, plus auth endpoints.
- Light/dark theming, optimistic updates with rollback, WCAG 2.1 AA (frontend).
- No real-time, no collaboration, no offline sync, no third-party integrations.

### Cross-Cutting Concerns Identified

- Authentication & session management (persistent sessions across restarts)
- Per-user data isolation (enforced on every task route)
- Server-side input validation (shared rules for create/amend)
- Error handling & client-side rollback semantics
- Containerized local deployment & data persistence (DB volume)

## Starter Template Evaluation

### Primary Technology Domain
Full-stack web: React + Vite SPA frontend, Fastify (Node/TypeScript) REST API,
PostgreSQL database, orchestrated with Docker Compose.

### Starter Options Considered
- **All-in-one full-stack (T3, RedwoodJS, Blitz):** rejected — they assume
  Next.js/their own server and would conflict with the chosen Fastify + Postgres
  + Docker Compose stack.
- **Backend generators (fastify-cli `fastify generate`):** viable for the API,
  but pulls an opinionated plugin layout heavier than this tiny CRUD surface needs.
- **Composed lightweight scaffold (SELECTED):** official Vite React-TS scaffold for
  the frontend + a minimal hand-assembled Fastify TS app + official Postgres image,
  in a small monorepo wired by Docker Compose. Best fit; nothing fights the stack.

### Selected Starter: Composed monorepo scaffold

**Rationale for Selection:**
Matches the deliberately-low complexity. Each tier uses its canonical, well-maintained
entry point; no framework lock-in; Docker Compose is the single orchestration surface
the user requested. "Project Setup" becomes the first implementation story.

**Initialization Commands:**

```bash
# Repo root
mkdir todo-app && cd todo-app

# Frontend (verified: create-vite 9.0.7, June 2026)
npm create vite@latest web -- --template react-ts

# Backend (Fastify v5.8.5, TypeScript) — minimal hand-assembled app
mkdir api && cd api && npm init -y
npm i fastify@5 && npm i -D typescript tsx @types/node
# (Postgres client + ORM added in the decisions step)

# E2E package
mkdir e2e   # Playwright project

# Orchestration
touch docker-compose.yml   # services: web, api, db (postgres:17)
```

**Architectural Decisions Provided by Starter:**

**Language & Runtime:** TypeScript across frontend and backend. Node 22 LTS
(satisfies Vite's 20.19+/22.12+ floor). Postgres 17 (official image).

**Styling Solution:** Hand-rolled components against DESIGN.md tokens
(shadcn/ui-compatible token names — adoptable later without rework).

**Build Tooling:** Vite for the SPA (HMR, fast build); tsx/tsc for the API.

**Testing Framework:** Vitest (unit — frontend store + backend logic),
Fastify inject / supertest (API integration), Playwright (E2E). Wired into
package.json scripts at setup (NFR5: QA from the start).

**Code Organization:** Monorepo — /web (SPA), /api (Fastify), /e2e (Playwright),
docker-compose.yml at root. Each service independently containerized.

**Development Experience:** `docker compose up` brings web + api + db online
locally; Vite HMR for frontend; tsx watch for API; Postgres data persisted to a
named volume.

**Note:** Project initialization using these commands should be the first
implementation story.

**Versions verified via web search (June 2026):** create-vite 9.0.7 · Fastify
v5.8.5 · Node 22 LTS · Postgres 17.

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (Block Implementation):** DB engine (Postgres 17), ORM
(Drizzle), auth/session mechanism (JWT in httpOnly cookie), validation (Zod),
frontend state (TanStack Query). All resolved below.

**Important Decisions (Shape Architecture):** styling (Tailwind v4), routing
(React Router), password hashing (argon2), CORS, error-response shape.

**Deferred Decisions (Post-MVP):** production hosting target, monitoring/
observability, rate limiting beyond auth endpoints, CI provider specifics
(GitHub Actions assumed). Deferred because PRD scope is local/single-user v1.

### Data Architecture
- **Database:** PostgreSQL 17 (official container). Local DB per user constraint;
  data persisted to a named Docker volume.
- **ORM / access:** Drizzle ORM (stable 0.44.x) + drizzle-kit for migrations.
  Code-first, SQL-close, tiny footprint — fits a one-table schema.
- **Schema:**
  - `users { id (uuid pk), email (unique, citext/lowercased), password_hash, created_at }`
  - `tasks { id (uuid pk), user_id (fk → users.id, indexed), title (varchar 280, not null),
    due_date (date, nullable), completed (boolean default false), created_at (timestamptz) }`
- **Validation:** Zod 4 schemas shared between client and server — one definition for
  task create/amend and auth payloads. Server rejects invalid input with 400 (NFR3).
- **Migrations:** drizzle-kit generate + migrate; run on API container start.
- **Caching:** none (NFR6 — out of scope at this scale).

### Authentication & Security
- **Mechanism:** JWT (via @fastify/jwt 10.0.0) stored in an **httpOnly, Secure,
  SameSite=Lax cookie** — not in JS-accessible storage. Persists across browser
  restarts via cookie maxAge (FR9). Stateless; no session table.
- **Password hashing:** argon2 (salted; never plaintext — NFR2). Min length 8.
- **Authorization / isolation:** every /tasks route reads user_id from the verified
  JWT and scopes all queries to it. Cross-user or unknown task → 404; missing/invalid
  token → 401 (FR10, NFR2).
- **Transport:** HTTPS in any deployed environment; local Docker is HTTP (dev only).
- **CORS:** @fastify/cors — web origin allowlisted; credentials enabled for the cookie.
- **Brute-force:** light @fastify/rate-limit on auth endpoints (nice-to-have).

### API & Communication Patterns
- **Style:** REST (from PRD addendum): `GET /tasks`, `POST /tasks`,
  `PATCH /tasks/:id` (amend title/date + toggle complete), `DELETE /tasks/:id`,
  plus `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`.
- **Error shape:** consistent JSON `{ error: <code>, message: <human> }`; 400 validation,
  401 unauth, 404 not-found/cross-user, 409 duplicate email (FR8).
- **Docs/contract:** OpenAPI optional; route Zod schemas are the source of truth
  (supports Postman MCP contract checks from NFR5).
- **Logging:** Fastify built-in pino.

### Frontend Architecture
- **Server state:** TanStack Query — handles fetching, cache, and optimistic
  mutations with automatic rollback + error surface (maps directly to NFR4 / the
  EXPERIENCE.md optimistic-update + toast pattern).
- **UI state:** plain React state/context (theme toggle, dialog open).
- **Routing:** React Router — `/login`, `/register`, `/` (List, auth-guarded).
- **Styling:** Tailwind CSS v4 via @tailwindcss/vite; DESIGN.md tokens declared in a
  CSS-first `@theme` block (keeps the shadcn/ui adoption path open).
- **Build:** Vite (HMR, production bundle).

### Infrastructure & Deployment
- **Orchestration:** Docker Compose — three services: `web` (Vite/nginx),
  `api` (Fastify/Node 22), `db` (postgres:17). DB on a named volume.
- **Config/secrets:** .env + Compose env vars — DB creds, JWT signing secret,
  cookie settings. No secrets committed.
- **CI/CD:** GitHub Actions assumed — lint + Vitest + API integration + Playwright
  on PR (NFR5). Detailed pipeline deferred (see TEA / bmad-testarch-ci).
- **Hosting / monitoring:** deferred — out of v1 scope.

### Decision Impact Analysis

**Implementation Sequence:**
1. Project Setup — monorepo, Docker Compose, Postgres, test infra wired.
2. Backend — Drizzle schema + migration, auth (JWT cookie), /tasks CRUD with
   Zod validation + per-user scoping.
3. Frontend — React Router shell, TanStack Query data layer, Tailwind tokens,
   task list + states.
4. E2E — Playwright across the journeys.

**Cross-Component Dependencies:**
- Zod schemas are shared → define before both API routes and frontend forms.
- JWT cookie contract (name, flags) shared by API (sets) and frontend (sends
  credentials) → fix early.
- Drizzle schema drives the API and the seed/test DB → first backend task.
- DESIGN.md tokens → Tailwind @theme → all components.

## Implementation Patterns & Consistency Rules

### Pattern Categories Defined
~6 conflict areas where AI agents could diverge: DB/API/code naming, project
structure, API/data formats, state management, error handling, validation sharing.

### Naming Patterns

**Database (Postgres + Drizzle):**
- Tables: plural snake_case → `users`, `tasks`.
- Columns: snake_case → `user_id`, `due_date`, `completed`, `created_at`.
- PKs: `id` (uuid, gen_random_uuid()). FKs: `<entity>_id` → `user_id`.
- Indexes: `idx_<table>_<col>` → `idx_tasks_user_id`.

**API:**
- Endpoints: plural nouns, kebab if multi-word → `/tasks`, `/auth/login`.
- Route params: `:id` (Fastify style) → `/tasks/:id`.
- JSON fields: **camelCase** → `dueDate`, `createdAt`, `userId`. The API layer maps
  DB snake_case ↔ JSON camelCase; the DB never leaks snake_case to clients.
- Status codes: 200 ok, 201 created, 204 deleted, 400 validation, 401 unauth,
  404 not-found/cross-user, 409 duplicate email.

**Code (TypeScript):**
- Components: PascalCase, file matches → `TaskRow.tsx`.
- Hooks: `useX` → `useTasks.ts`. Utils/other modules: camelCase → `formatDate.ts`.
- Functions/vars: camelCase. Types/interfaces: PascalCase. Constants: UPPER_SNAKE.

### Structure Patterns

**Monorepo (npm workspaces):**
```
todo-app/
  web/            React + Vite SPA
    src/
      components/  presentational (TaskRow, DateChip, EmptyState…)
      features/    feature slices (tasks/, auth/) — hooks + views
      lib/         api client, query client, theme
      App.tsx, main.tsx
  api/            Fastify service
    src/
      routes/      tasks.ts, auth.ts
      db/          schema.ts (Drizzle), migrations/, client.ts
      plugins/     auth (jwt), cors, error-handler
      app.ts, server.ts
  shared/         Zod schemas + inferred types (imported by web AND api)
  e2e/            Playwright specs + fixtures
  docker-compose.yml
```
- **Tests:** unit co-located as `*.test.ts(x)` beside source; API integration tests
  in `api/src/routes/*.test.ts` (Fastify inject + test DB); E2E in `e2e/`.
- **Shared validation:** Zod schemas live ONCE in `shared/`; both tiers import them
  (web for form checks, api for route validation). Never duplicate a schema.

### Format Patterns
- **API responses:** return the resource directly (no `{data}` wrapper) on success;
  lists return a bare JSON array. Errors ALWAYS `{ "error": "<code>", "message": "<human>" }`.
- **Dates:** `dueDate` is a calendar date → `"YYYY-MM-DD"` string (no time/tz).
  `createdAt` → full ISO-8601 timestamp (UTC). Overdue is computed client-side in
  local tz (per EXPERIENCE.md), never stored.
- **Booleans:** real JSON `true/false`. **Nulls:** `dueDate: null` means undated
  (always send `null` explicitly rather than omitting).

### Communication Patterns (State)
- **Server state via TanStack Query only** — no Redux/Zustand for server data.
- Query keys: `['tasks']`, `['auth','me']`. Mutations invalidate `['tasks']`.
- **Optimistic mutations** follow one shape: `onMutate` (snapshot + apply),
  `onError` (rollback to snapshot + surface toast), `onSettled` (invalidate).
- Updates are **immutable**; never mutate cached arrays in place.
- UI-only state (theme, dialog open) via React `useState`/context — never in Query.

### Process Patterns
- **Error handling:** one Fastify error-handler plugin maps thrown/validation errors
  to the `{error,message}` shape + status. Frontend surfaces failures via the single
  `errorToast` pattern (EXPERIENCE.md), preserving in-progress input (NFR4). Distinguish
  logged (server, pino) from user-facing (toast) errors.
- **Loading states:** TanStack Query `isPending`/`isError` drive UI; initial list fetch
  shows the skeleton state; mutations are optimistic (no spinner on toggle).
- **Auth flow:** API sets the JWT httpOnly cookie on login/register; web sends
  `credentials: 'include'`; a route guard redirects unauthenticated users to `/login`;
  401 from any call clears auth state and redirects.
- **Validation timing:** client validates on submit for UX; server always re-validates
  (source of truth) — client validation never trusted.

### Enforcement Guidelines

**All AI agents MUST:**
- Use snake_case in DB, camelCase in JSON & TS; never cross the streams.
- Import shared Zod schemas from `shared/`; never redefine a payload shape.
- Return resources unwrapped; emit errors only as `{error,message}`.
- Implement every task mutation through the optimistic onMutate/onError/onSettled shape.
- Co-locate unit tests; write the API integration test alongside each route.

**Pattern Examples**
- ✅ `GET /tasks` → `[{ "id": "...", "title": "Call dentist", "dueDate": "2026-06-05",
  "completed": false, "createdAt": "2026-06-01T09:00:00Z" }]`
- ✅ Error → `{ "error": "validation_error", "message": "Title is required." }` (400)
- ❌ `{ "data": [...], "success": true }` wrapper · ❌ `due_date` in JSON ·
  ❌ a second Zod schema for tasks inside `web/`.

## Project Structure & Boundaries

### Complete Project Directory Structure
```
todo-app/
├── README.md
├── package.json                 # npm workspaces: web, api, shared, e2e
├── docker-compose.yml           # services: web, api, db (postgres:17)
├── .env.example                 # DB creds, JWT_SECRET, cookie config, PORTs
├── .gitignore
├── .github/
│   └── workflows/
│       └── ci.yml               # lint + unit + api-integration + e2e
│
├── shared/                      # @todo/shared — imported by web AND api
│   ├── package.json
│   └── src/
│       ├── schemas.ts           # Zod: taskCreate, taskUpdate, register, login
│       └── types.ts             # z.infer types (Task, User, payloads)
│
├── api/                         # Fastify service (Node 22, TS)
│   ├── package.json
│   ├── Dockerfile
│   ├── tsconfig.json
│   ├── drizzle.config.ts
│   └── src/
│       ├── server.ts            # boot: listen
│       ├── app.ts               # build Fastify instance + register plugins
│       ├── db/
│       │   ├── client.ts        # drizzle(pg) connection
│       │   ├── schema.ts        # users, tasks tables
│       │   └── migrations/      # drizzle-kit generated SQL
│       ├── plugins/
│       │   ├── jwt.ts           # @fastify/jwt + httpOnly cookie
│       │   ├── cors.ts          # @fastify/cors (credentials)
│       │   └── error-handler.ts # → {error,message} + status
│       ├── routes/
│       │   ├── auth.ts          # register, login, logout, me
│       │   ├── auth.test.ts     # integration (inject + test DB)
│       │   ├── tasks.ts         # GET/POST/PATCH/DELETE /tasks
│       │   └── tasks.test.ts    # integration incl. isolation cases
│       └── lib/
│           └── mappers.ts       # DB snake_case ↔ JSON camelCase
│
├── web/                         # React + Vite SPA (TS)
│   ├── package.json
│   ├── Dockerfile               # build → nginx serve
│   ├── vite.config.ts           # @tailwindcss/vite plugin
│   ├── tsconfig.json
│   ├── index.html
│   └── src/
│       ├── main.tsx             # Query client, Router providers
│       ├── App.tsx              # routes + auth guard
│       ├── index.css            # @import "tailwindcss"; @theme tokens
│       ├── lib/
│       │   ├── api.ts           # fetch wrapper (credentials: include)
│       │   ├── queryClient.ts
│       │   └── theme.ts         # light/dark, OS pref + toggle
│       ├── components/          # TaskRow, DateChip, Checkbox, EmptyState,
│       │   │                    #   ConfirmDialog, ErrorToast, Button
│       │   └── *.tsx + *.test.tsx
│       └── features/
│           ├── auth/            # LoginPage, RegisterPage, useAuth, guard
│           └── tasks/           # ListPage, useTasks, useTaskMutations,
│                                #   ordering.ts (+ *.test.ts), overdue.ts
│
└── e2e/                         # Playwright
    ├── package.json
    ├── playwright.config.ts
    ├── fixtures/                # auth/session helpers, test user
    └── specs/
        ├── auth.spec.ts
        ├── tasks.spec.ts        # create, complete, delete, empty, error
        └── isolation.spec.ts
```

### Architectural Boundaries

**API Boundaries:** the Fastify service is the only thing that touches Postgres.
Public surface = the REST endpoints. Auth boundary = the `jwt` plugin verifies the
cookie and injects `request.user.id`; every `/tasks` handler scopes queries to it.
Data-access boundary = Drizzle in `db/`; routes never write raw SQL.

**Component Boundaries (web):** `components/` are presentational (props in, events
out — no data fetching). `features/` own data: hooks (`useTasks`,
`useTaskMutations`) call the API via `lib/api.ts` and TanStack Query. Pages compose
components + hooks. The DESIGN tokens → Tailwind `@theme` → components.

**Service Boundaries:** web ↔ api over HTTP/JSON only; api ↔ db over the Drizzle
connection only. No shared runtime between services; the only shared code is
`shared/` (pure schemas/types, no I/O).

**Data Boundaries:** `users` and `tasks` tables; `tasks.user_id` FK enforces
ownership; all reads/writes filtered by `user_id`. No caching layer.

### Requirements → Structure Mapping

| Requirement | Lives in |
|-------------|----------|
| FR1–FR3 create/amend/clear (+ validation) | `api/routes/tasks.ts`, `shared/schemas.ts`, `web/features/tasks/` |
| FR4 complete toggle | `tasks.ts` (PATCH), `web/features/tasks/useTaskMutations.ts` |
| FR5 delete + confirm | `tasks.ts` (DELETE), `web/components/ConfirmDialog.tsx` |
| FR6 ordering | `web/features/tasks/ordering.ts` (+ test) |
| FR7 error + input retention | `api/plugins/error-handler.ts`, `web/components/ErrorToast.tsx` |
| FR8 register (+ dup email 409) | `api/routes/auth.ts`, `web/features/auth/RegisterPage` |
| FR9 login/logout + persistent session | `api/plugins/jwt.ts`, `auth.ts`, `web/features/auth/useAuth` |
| FR10 isolation (401/404) | `jwt` plugin + per-route `user_id` scoping; `tasks.test.ts`, `isolation.spec.ts` |
| Overdue (local tz, whole-day) | `web/features/tasks/overdue.ts` (+ test) |
| Theming (light/dark) | `web/lib/theme.ts`, `index.css` `@theme` |

**Cross-cutting:** Auth → `api/plugins/jwt.ts` + `web/features/auth/`. Validation →
`shared/schemas.ts` (one source). Error shape → `error-handler.ts` + `ErrorToast`.

### Integration Points
- **Internal:** web calls api via `lib/api.ts` (always `credentials:'include'`);
  api talks to db via Drizzle client.
- **External:** none (no third-party services in v1).
- **Data flow:** UI action → TanStack Query mutation (optimistic) → `lib/api.ts`
  → Fastify route (Zod-validate → JWT-scope → Drizzle) → Postgres → JSON (camelCase)
  → Query cache reconcile → render; on error → rollback + ErrorToast.

### File Organization Patterns
- **Config:** per-workspace (`tsconfig`, `package.json`, `Dockerfile`); root holds
  workspace manifest, compose, CI, `.env.example`.
- **Source:** api by layer (routes/db/plugins/lib); web by component vs feature.
- **Tests:** unit/integration co-located; E2E isolated in `e2e/`.
- **Assets:** minimal — `web/public/` for favicon/icons only.

### Development Workflow Integration
- **Dev:** `docker compose up` → db + api (tsx watch) + web (Vite HMR). DB on a
  named volume; migrations run on api start.
- **Build:** web → static bundle served by nginx; api → compiled TS on Node 22.
- **Deploy:** each service is its own image; Compose is the local orchestration
  (production target deferred).

## Architecture Validation Results

### Coherence Validation ✅
**Decision Compatibility:** All technologies are mutually compatible at verified
current versions (Node 22, Vite 7/create-vite 9, Fastify 5.8.5, Drizzle 0.44.x +
Postgres 17, Tailwind v4, Zod 4, @fastify/jwt 10). No contradictory choices.
**Pattern Consistency:** snake_case-DB / camelCase-JSON mapping, single shared Zod
source, and the onMutate/onError/onSettled optimistic shape are consistent with the
TanStack Query + Fastify + Drizzle decisions.
**Structure Alignment:** the monorepo (web/api/shared/e2e) realizes the boundaries —
shared schemas have a home, the data-access boundary lives in api/db, the auth
boundary in api/plugins/jwt.

### Requirements Coverage Validation ✅
**Functional Requirements:** FR1–FR10 each mapped to concrete files (see
Requirements → Structure Mapping). No uncovered FR.
**Non-Functional Requirements:**
- NFR1 Durability → Postgres on a named volume.
- NFR2 Isolation/credentials → JWT cookie + per-route user_id scoping (401/404),
  argon2 hashing, HTTPS in deployed envs.
- NFR3 Validation → shared Zod, server re-validates (400).
- NFR4 Error transparency → error-handler plugin + ErrorToast + optimistic rollback.
- NFR5 QA-throughout → co-located unit + per-route integration + Playwright E2E,
  wired into CI.
- NFR6 Simplicity → no cache, performance an explicit non-goal, hosting/monitoring
  deferred.

### Implementation Readiness Validation ✅
**Decision Completeness:** all critical decisions documented with verified versions.
**Structure Completeness:** complete directory tree, boundaries, and FR mapping.
**Pattern Completeness:** naming, structure, format, state, and process patterns all
specified with good/anti-pattern examples.

### Gap Analysis Results
**Critical Gaps:** none.
**Important Gaps:** none.
**Minor Gaps (deferred, non-blocking):**
- JWT lifetime/refresh: long-lived token via cookie maxAge fits single-user; pick a
  concrete expiry (e.g., 30 days) at implementation. No refresh-token flow in v1.
- HTTPS is deployed-env only; local Docker is HTTP (dev). Tied to deferred hosting.
- CI pipeline specifics deferred to TEA (bmad-testarch-ci).
- Rate limiting on auth endpoints is nice-to-have, not required for single-user v1.

### Validation Issues Addressed
No blocking issues. Minor gaps logged above with explicit deferral rationale.

### Architecture Completeness Checklist

**Requirements Analysis**
- [x] Project context thoroughly analyzed
- [x] Scale and complexity assessed
- [x] Technical constraints identified
- [x] Cross-cutting concerns mapped

**Architectural Decisions**
- [x] Critical decisions documented with versions
- [x] Technology stack fully specified
- [x] Integration patterns defined
- [x] Performance considerations addressed (explicit non-goal at this scale)

**Implementation Patterns**
- [x] Naming conventions established
- [x] Structure patterns defined
- [x] Communication patterns specified
- [x] Process patterns documented

**Project Structure**
- [x] Complete directory structure defined
- [x] Component boundaries established
- [x] Integration points mapped
- [x] Requirements to structure mapping complete

### Architecture Readiness Assessment
**Overall Status:** READY FOR IMPLEMENTATION (all 16 checklist items confirmed; no critical gaps)
**Confidence Level:** high
**Key Strengths:** tight scope-to-stack fit; no over-engineering; consistency rules
purpose-built for multi-agent implementation; every requirement traceable to a file.
**Areas for Future Enhancement:** production hosting + HTTPS, observability,
rate limiting, JWT refresh — all deferred by design.

### Implementation Handoff
**AI Agent Guidelines:**
- Follow all architectural decisions exactly as documented.
- Use the implementation patterns consistently (snake_case DB / camelCase JSON,
  shared Zod, optimistic mutation shape, {error,message} responses).
- Respect project structure and boundaries.
- Refer to this document for all architectural questions.

**First Implementation Priority:** Project Setup — scaffold the monorepo
(`npm create vite@latest web -- --template react-ts`, Fastify api, shared, e2e),
docker-compose with postgres:17, and wire Vitest/Playwright test commands.
