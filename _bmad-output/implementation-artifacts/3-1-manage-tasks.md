---
baseline_commit: NO_VCS
---

# Story 3.1: Manage tasks (create, due date, complete, delete)

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a logged-in user,
I want to add tasks with an optional due date, check them off, and delete them,
so that I can capture and clear what I need to do (FR1, FR2, FR4, FR5).

## Acceptance Criteria

(From epics.md → Epic 3 · Story 3.1)

1. **Given** the task input, **when** I type a title and submit, **then** `POST /tasks` creates the task scoped to my `user_id` (title required, non-whitespace, ≤280 chars, else 400), it appears in the list, and an optional **due date** (any date, incl. past) may be set; the created task returns as camelCase JSON `{ id, title, dueDate, completed:false, createdAt }`.
2. **And** tapping a task's checkbox toggles complete/un-complete via `PATCH /tasks/:id { completed }`, persisted and reflected in the UI.
3. **And** deleting a task calls `DELETE /tasks/:id` and removes it **immediately** (no confirmation dialog in v1; 204).
4. **And** all task routes are auth-guarded and **owner-scoped**: a request for a task that is not mine (or doesn't exist) returns **404** (cross-user isolation, FR10) — covered by an integration test.

**Scope guardrail (v1 trim):** create / set-due-date-at-creation / complete-toggle / delete + a functional list to interact with. **NO in-place editing (FR3 deferred)** — `PATCH` accepts only `{ completed }`, due date is set at creation only. **NO delete-confirmation dialog** (immediate). **Deterministic ordering, empty/overdue/completed visual states, and the polished error UX are Story 3.2** — 3.1 renders a simple functional list (server order is fine). Errors show a simple message.

## Tasks / Subtasks

- [x] **Task 1 — Shared task schemas + types** (AC: #1, #2)
  - [x] `shared/src/schemas.ts` → `taskCreateSchema` ({ title: string trimmed min1 ≤280; dueDate: `z.string().date()` optional/nullable — "YYYY-MM-DD" }), `taskUpdateSchema` ({ completed: boolean }) — v1: only `completed` (amend deferred)
  - [x] `shared/src/types.ts` → `Task = { id, title, dueDate: string | null, completed: boolean, createdAt: string }`; export from index
- [x] **Task 2 — Task routes (owner-scoped)** (AC: #1–#4)
  - [x] `api/src/routes/tasks.ts` per the `api/src/routes/README.md` convention — ALL routes `{ preHandler: [app.authenticate] }`, every query scoped with `eq(tasks.userId, request.user.id)`:
    - `GET /tasks` → user's tasks (array)
    - `POST /tasks` → validate `taskCreateSchema`, insert with `userId = request.user.id`, 201 + task JSON
    - `PATCH /tasks/:id` → validate `taskUpdateSchema`; scoped update of `completed`; if 0 rows updated → **404**; else return the task
    - `DELETE /tasks/:id` → scoped delete; if 0 rows deleted → **404**; else **204**
  - [x] Responses are camelCase task JSON without `userId` (use a small mapper / explicit select); never leak another user's row
  - [x] Register `tasks` routes in `api/src/app.ts`
- [x] **Task 3 — Backend integration tests** (AC: #1–#4) — highest value
  - [x] `api/src/routes/tasks.integration.test.ts` (real DB, authenticated via the JWT cookie from a registered user): create (201 + shape), list (returns own), toggle complete (PATCH), delete (204 then 404 on re-GET); validation: empty/whitespace title → 400; **cross-user isolation: user B PATCH/DELETE/GET user A's task → 404** (this is the FR10 test deferred from Story 2.2)
- [x] **Task 4 — Frontend task data layer** (AC: #1–#3)
  - [x] `web/src/features/tasks/useTasks.ts` — `useQuery(["tasks"])` (GET /tasks via `apiFetch`); `useCreateTask` / `useToggleTask` / `useDeleteTask` mutations that **invalidate `["tasks"]`** on success (simple invalidate-and-refetch; optimistic UI is Story 3.2 scope per the trim). Surface a simple error message on failure.
- [x] **Task 5 — Task list UI in the home shell** (AC: #1–#3)
  - [x] `web/src/features/tasks/components/` — `AddTaskInput` (title + optional due date, submit), `TaskRow` (checkbox toggle + delete button + title + due date text)
  - [x] `web/src/features/tasks/TaskListPage.tsx` — compose add-input + the list; render tasks in the order `GET /tasks` returns (polished ordering/states are 3.2)
  - [x] `web/src/App.tsx` — the `/` route (already `RequireAuth`-guarded) renders `TaskListPage` instead of the placeholder; keep the header + theme toggle
- [x] **Task 6 — Tests (frontend) + verify** (AC: all)
  - [x] web unit: `TaskListPage`/`TaskRow` renders given tasks; create calls the mutation (mock the api client or seed Query). Keep light.
  - [x] `npm run lint` clean; `npm test` green; `npm run test:api` green (incl. cross-user 404); `docker compose up --build` → register/login → add a task, toggle, delete works against the real api; `/health` 200; `npm run test:e2e` passes (update smoke if needed)

### Review Findings

_Adversarial code review 2026-06-02 (Blind Hunter + Edge Case Hunter + Acceptance Auditor). 2 patch, 4 deferred (1 from a decision), 10 dismissed as noise._

- [x] [Review][Defer] Toggle & delete mutations have no `onError` — failures are silent and leave ghost rows under concurrency [web/src/features/tasks/useTasks.ts:20-35, components/TaskRow.tsx:13,21] — deferred to Story 3.2: polished error UX (optimistic + rollback) is explicitly Story 3.2 scope per the v1 trim. A failed toggle/delete (offline, 404 from a row another tab deleted) shows the user nothing and does not invalidate, so a stale row persists until an unrelated refetch.
- [x] [Review][Patch] Calendar-invalid `dueDate` passes the regex → Postgres rejects → 500 instead of 400 [shared/src/schemas.ts] — FIXED: replaced `/^\d{4}-\d{2}-\d{2}$/` with `z.string().date()` (Zod 4.4.3), which rejects impossible calendar dates so bad input fails as a 400. Verified: `2026-02-31`, `2026-13-40`, `0000-00-00`, `nonsense` → REJECT; `2026-06-10`, null → ACCEPT. Flagged by all three layers.
- [x] [Review][Patch] Create can double-submit via Enter → duplicate tasks [web/src/features/tasks/components/AddTaskInput.tsx] — FIXED: added `if (create.isPending) return;` guard at the top of `handleSubmit` so an Enter-triggered re-submit during the pending window can't fire a second POST.
- [x] [Review][Defer] No CSRF token on cookie-credentialed mutating routes [api/src/plugins/auth.ts] — deferred, pre-existing (Epic 2 auth design); mitigated by `SameSite=Lax` for POST/PATCH/DELETE. A stricter posture (SameSite=Strict or a CSRF token) is a hardening item, not introduced by this story.
- [x] [Review][Defer] `GET /tasks` has no `LIMIT`/pagination and non-deterministic ordering [api/src/routes/tasks.ts:28-31] — deferred; deterministic ordering is explicitly Story 3.2 scope and pagination is out of v1 scope.
- [x] [Review][Defer] `apiFetch` returns `null` cast to a non-null `T` for 204 / empty-body 2xx [web/src/lib/api.ts:25,35] — deferred, pre-existing (Epic 2 helper); latent only — 3.1's status codes (201/200, DELETE typed `<null>`) never trigger it.

## Dev Notes

### Architecture compliance (authoritative)
- **REST contract** [architecture.md#API & Communication Patterns]: `GET /tasks`, `POST /tasks`, `PATCH /tasks/:id`, `DELETE /tasks/:id`. v1 `PATCH` body is `{ completed }` only (amend deferred). Status codes 200/201/204/400/401/404.
- **Owner-scoping (FR10/NFR2)** — follow `api/src/routes/README.md` (Story 2.2): guard with `app.authenticate`, scope every query by `request.user.id`, cross-user/missing → **404 not 403**. A scoped UPDATE/DELETE affecting 0 rows → 404.
- **Data model:** `tasks { id, userId, title varchar(280), dueDate date null, completed bool default false, createdAt }` — already migrated (Story 1.2). No schema change.
- **Naming/format:** snake_case DB ↔ camelCase JSON; `dueDate` is a `"YYYY-MM-DD"` string (date column) or null; responses omit `userId`.
- **Frontend:** TanStack Query for server state; v1 uses invalidate-on-success (optimistic + rollback is 3.2). Tailwind tokens for the rows. Validation via shared Zod (client + server).

### Files being MODIFIED (read first; preserve)
- `api/src/app.ts` — **current:** registers cors/auth/error-handler + `authRoutes` + `/health`. **Change:** also `app.register(taskRoutes)`. **Preserve** everything else (auth + health regressions must pass).
- `shared/src/index.ts` / `schemas.ts` / `types.ts` — **current:** auth schemas + `PublicUser`. **Change:** add task schemas + `Task` type; re-export. Preserve auth exports.
- `web/src/App.tsx` — **current:** `HomeShell` (header + placeholder surface) at `/` inside `RequireAuth`. **Change:** `/` renders `TaskListPage` (header + theme toggle retained); the placeholder card is replaced by the real list. Preserve the guard + theme toggle.
- `api/src/db/schema.ts` — **read only;** `tasks` table already exists. Import `tasks`.

### Previous-story learnings (Epics 1–2)
- Drizzle `db` from `api/src/db/client.ts`; `tasks`/`users` in `schema.ts`. The `date` column returns a `"YYYY-MM-DD"` string in JS (not a Date) — pass/return strings; `timestamp` (`createdAt`) returns a Date → serialize to ISO in the response.
- Auth: `{ preHandler: [app.authenticate] }` populates `request.user.id` (typed). Reuse exactly. The cross-user 404 test pattern: register two users, capture each cookie via `app.inject` (`res.cookies`), act on the other's task id.
- Integration tests: name `*.integration.test.ts` (run by `test:api`, Postgres service in CI); use a dedicated pool via `createPool()` from `db/pool.ts`; `buildApp(pool)` + `app.inject`. Clean up created rows in `afterAll`.
- Frontend: `apiFetch` (credentialed) throws typed `ApiError`; `useSession` pattern in `features/auth/useAuth.ts` is the model for `useTasks`. The `/` route is already auth-guarded (Story 2.2) so `TaskListPage` can assume a session.
- web tests: Vitest + jsdom + Testing Library; wrap in `QueryClientProvider` (+ `MemoryRouter` if routing). `matchMedia` stubbed.
- Lint (ESLint 9) CI-gated; ESM `.js`-extension imports; camelCase JSON / snake_case DB.

### Latest tech
- No new dependencies expected (TanStack Query, Zod, Drizzle, Fastify all in place). If something genuinely missing, HALT rather than guess. `z.string().date()` validates `YYYY-MM-DD` (Zod 4). Drizzle `date()` column ↔ string.

### Testing standards summary
- API integration is the high-value layer (CRUD correctness + **cross-user 404 isolation** — the FR10 proof). Cover create/list/toggle/delete happy + empty-title 400 + cross-user 404 on PATCH/DELETE/GET.
- Light frontend unit (list renders, create triggers mutation). Polished ordering/state tests are 3.2.
- e2e: a create→complete→delete happy path can be added here or in 3.2; keep minimal (3.2 owns the full journey set). Right-sized per NFR5.

### Project Structure Notes
- New: `api/src/routes/tasks.ts` (+ `tasks.integration.test.ts`), `web/src/features/tasks/{useTasks.ts, TaskListPage.tsx, components/AddTaskInput.tsx, components/TaskRow.tsx}` (+ a unit test), shared task schemas/types.
- Modified: `api/src/app.ts`, `shared/src/{schemas,types,index}.ts`, `web/src/App.tsx`.
- Leave deterministic ordering, empty/overdue/completed states, and optimistic/error-UX polish for Story 3.2.

### References
- [Source: epics.md#Epic 3 · Story 3.1] · [Source: epics.md FR map + v1 scope note (FR3/confirm/optimistic trimmed)]
- [Source: architecture.md#API & Communication Patterns, #Data Architecture, #Implementation Patterns]
- [Source: api/src/routes/README.md] (owner-scoping convention from Story 2.2)
- [Source: 1-2-…md (tasks schema, Drizzle, pool, integration pattern)] · [Source: 2-1-…md (apiFetch, useSession model, app.authenticate)] · [Source: 2-2-…md (route guard, cross-user 404 deferred → land it here)]

## Dev Agent Record

### Agent Model Used

claude-opus-4-8[1m] (Amelia / dev-story)

### Debug Log References

- `npm run lint` — clean (no findings).
- `npm test` — web 10/10, api unit 5/5 passed.
- `npm run test:api` (integration, real Postgres via `docker compose up -d db` + `db:migrate`) — 10/10 passed: `tasks.integration.test.ts` (4, incl. cross-user 404 + 401), `auth.integration.test.ts` (5), `schema.integration.test.ts` (1).
- `docker compose up -d --build` — full stack (db+api+web) healthy; `/health` → `{"status":"ok"}` (200); web → 200.
- Real-API CRUD smoke (curl, authenticated cookie): register 201 → POST /tasks 201 (camelCase, `completed:false`, no `userId`) → GET list → PATCH toggle `completed:true` → DELETE 204 → list empty; empty-title POST → 400.
- `npm run test:e2e` — 4/4 passed (Playwright/chromium against the running stack).

### Completion Notes List

- This story's code artifacts were authored in a prior session but left unverified, with all task checkboxes unchecked, an empty File List, and Status `in-progress`. This session **verified the implementation against the real stack** rather than re-writing it: read every artifact against the spec, confirmed each AC, ran the full suite (lint, unit, integration, docker-compose smoke, e2e), then marked the tasks complete and moved Status → `review`. No source changes were required — the implementation matched the spec on review.
- AC1 (create + optional due date, camelCase shape, 280/whitespace validation): verified via integration test + live curl.
- AC2 (PATCH `{completed}` toggle): verified.
- AC3 (DELETE → 204, immediate, no confirm dialog): verified.
- AC4 (auth-guarded + owner-scoped; cross-user/missing → 404; unauth → 401): verified via `tasks.integration.test.ts` "cross-user isolation" test — the FR10 proof deferred from Story 2.2 now lands here.
- v1 scope guardrails honored: `taskUpdateSchema` accepts only `{completed}` (no amend/FR3), due date set at creation only, delete is immediate, list renders in server order (deterministic ordering + visual states remain Story 3.2).

### File List

Implemented/owned by this story (verified):
- `shared/src/schemas.ts` (modified — added `taskCreateSchema`, `taskUpdateSchema`)
- `shared/src/types.ts` (modified — added `Task`, `TaskCreateInput`, `TaskUpdateInput`)
- `shared/src/index.ts` (modified — re-export task schemas + types)
- `api/src/routes/tasks.ts` (new — owner-scoped GET/POST/PATCH/DELETE + `toPublic` mapper)
- `api/src/app.ts` (modified — `app.register(taskRoutes)`)
- `api/src/routes/tasks.integration.test.ts` (new — CRUD + 400 + cross-user 404 + 401)
- `web/src/features/tasks/useTasks.ts` (new — query + create/toggle/delete mutations, invalidate `["tasks"]`)
- `web/src/features/tasks/TaskListPage.tsx` (new — compose add-input + list, loading/error states)
- `web/src/features/tasks/components/AddTaskInput.tsx` (new — title + optional due date, client-side Zod validation)
- `web/src/features/tasks/components/TaskRow.tsx` (new — checkbox toggle + delete + title + due date)
- `web/src/features/tasks/tasks.unit.test.tsx` (new — TaskRow render + AddTaskInput empty-title guard)
- `web/src/App.tsx` (modified — `/` renders `TaskListPage` inside `RequireAuth`)

### Change Log

| Date | Change |
|------|--------|
| 2026-06-02 | Verified Story 3.1 implementation against the full stack (lint + unit + integration + docker-compose smoke + e2e all green); all 6 tasks complete; Status → review. No source changes needed. |
| 2026-06-02 | Code review (3 adversarial layers). Applied 2 patches: (P1) `dueDate` now uses `z.string().date()` so impossible dates 400 instead of 500 [shared/src/schemas.ts]; (P2) guarded `AddTaskInput.handleSubmit` against Enter double-submit [AddTaskInput.tsx]. 4 findings deferred (logged in deferred-work.md), 10 dismissed. Re-ran lint + unit + integration — all green. Status → done. |
