---
stepsCompleted: [1, 2, 3]
inputDocuments:
  - _bmad-output/planning-artifacts/prds/prd-todo-app-2026-06-01/prd.md
  - _bmad-output/planning-artifacts/prds/prd-todo-app-2026-06-01/addendum.md
  - _bmad-output/planning-artifacts/architecture.md
  - _bmad-output/planning-artifacts/ux-designs/ux-todo-app-2026-06-01/DESIGN.md
  - _bmad-output/planning-artifacts/ux-designs/ux-todo-app-2026-06-01/EXPERIENCE.md
---

# todo-app - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for todo-app, decomposing the requirements from the PRD, UX Design, and Architecture into implementable stories.

## Requirements Inventory

### Functional Requirements

FR1: A user can create a task with a title (required, non-whitespace, ≤280 chars; empty/whitespace rejected).
FR2: A user can set a due date on a task (optional at creation; any date including the past — a past date is immediately overdue).
FR3: A user can amend a task's title and its due date, and can clear (remove) the due date; amended titles use the same validation as FR1.
FR4: A user can mark a task complete and un-complete it (boolean flag, no separate date).
FR5: A user can delete a task; deletion requires an explicit confirmation step and is permanent.
FR6: A user can view their tasks as a single list in a deterministic order (incomplete before completed; within each group by due date ascending, undated last; ties by creation time).
FR7: When any task operation fails, the user sees a clear error message and the input being edited is preserved (never silently discarded).
FR8: A user can create an account with email + password; an already-registered email is rejected (409).
FR9: A user can log in and log out; a logged-in session persists across browser restarts until explicit logout.
FR10: A user sees and can act on only their own tasks; no valid session → 401; another user's or nonexistent task → 404 (no existence disclosure).

### NonFunctional Requirements

NFR1: Durability — tasks stored server-side, survive sessions and device changes.
NFR2: Data isolation & credential security — per-user scoping on every task op; passwords stored as salted argon2 hash (min length 8); HTTPS in deployed environments.
NFR3: Input validation — server validates all input (non-empty trimmed title within cap, well-formed date); invalid → 400; client never trusted as gatekeeper.
NFR4: Error transparency — clear messages on failure, input retained, no silent loss; no automatic retry/offline queue in v1.
NFR5: Quality / QA-throughout — ATDD (acceptance criteria authored with each story); tests written alongside each component; coverage right-sized to risk (real coverage on persistence, overdue boundary, API behavior, per-user isolation; light on basic CRUD happy paths); E2E covers every user journey; no load/perf testing.
NFR6: Simplicity — scale and performance are explicit non-goals; simplest design that satisfies the above wins.

### Additional Requirements

(From Architecture — technical requirements that shape implementation)

- **STARTER / SETUP (Epic 1, Story 1):** Composed monorepo scaffold via npm workspaces — `web` (Vite react-ts), `api` (Fastify + TS), `shared` (Zod schemas/types), `e2e` (Playwright). Docker Compose with services web / api / db (postgres:17, named volume). Test infra wired immediately: Vitest (unit), Fastify inject/supertest (API), Playwright (E2E); commands in package.json.
- **Stack (verified versions):** React + Vite 7 (create-vite 9), Fastify 5.8.5, Node 22 LTS, PostgreSQL 17, Drizzle ORM 0.44.x + drizzle-kit, @fastify/jwt 10, Zod 4, TanStack Query, Tailwind CSS v4, argon2.
- **REST API contract:** `GET /tasks`, `POST /tasks`, `PATCH /tasks/:id` (amend title/date + toggle complete), `DELETE /tasks/:id`; auth: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`.
- **Data model:** `users { id uuid pk, email unique, password_hash, created_at }`; `tasks { id uuid pk, user_id fk(indexed), title varchar(280), due_date date null, completed bool default false, created_at timestamptz }`.
- **Auth mechanism:** JWT in httpOnly + Secure + SameSite=Lax cookie; stateless; persists via cookie maxAge; route guard; 401 clears auth.
- **Consistency rules:** snake_case in DB / camelCase in JSON; shared Zod schemas (single source); responses unwrapped (bare resource/array); errors always `{error, message}`; status codes 200/201/204/400/401/404/409; optimistic mutation shape (onMutate snapshot+apply, onError rollback+toast, onSettled invalidate).
- **Migrations:** drizzle-kit generate + migrate; run on API container start.
- **CI:** GitHub Actions (lint + unit + API integration + E2E) — pipeline detail deferred to TEA.

### UX Design Requirements

UX-DR1: Implement DESIGN.md design tokens as the Tailwind v4 `@theme` (colors light+dark, typography scale/weights, spacing 4px scale, radii, component tokens).
UX-DR2: Light + dark theme that follows OS preference with a manual toggle.
UX-DR3: Build the component set with the specified visual + behavioral specs — circular Checkbox (fill + ~150ms scale spring on check), TaskRow (surface/border, completed=muted strikethrough), DateChip (tappable; red text when overdue+incomplete), Button (primary/secondary/destructive), ConfirmDialog (scrim, focus trap), EmptyState, ErrorToast (non-blocking, auto-dismiss + manual close), auth form fields.
UX-DR4: Empty / first-run state — friendly prompt + prominent "Add your first task" affordance (the empty state is the onboarding).
UX-DR5: Overdue state — incomplete task past due shows a quiet red date; computed in the user's local timezone on whole-calendar-day boundaries (due today is not overdue until next day); never applied to completed tasks.
UX-DR6: Completed state — completed tasks stay visible with muted strikethrough; never hidden/auto-removed; never shown red.
UX-DR7: Deterministic list ordering — incomplete before completed; within group due-date ascending, undated last; ties by createdAt (oldest first).
UX-DR8: Optimistic updates with rollback + ErrorToast on failure; completion motion (spring) and state transitions respect `prefers-reduced-motion`; input focus retained after committing a task (rapid capture).
UX-DR9: Accessibility floor WCAG 2.1 AA — full keyboard reach (Tab, Enter/Space toggle, Enter commits, Esc cancels dialog), visible accent focus ring, overdue never signaled by color alone (paired text/aria label "Overdue, was due {date}"), labeled checkbox reporting state, dialog focus-trap + return focus, ≥44px touch targets.
UX-DR10: Microcopy/voice — placeholder "Add a task…", empty "Nothing here yet. / Add your first task and give it a deadline.", save-failed "Couldn't save — try again.", delete confirm "Delete this task? This can't be undone." (Cancel/Delete), auth error "That email or password didn't work." (no detail leak).
UX-DR11: Responsive single-column web layout (~640px), one interaction model across phone/desktop (delete via row affordance → confirm dialog, no swipe); row actions hover-revealed on desktop, always-visible on touch.

### FR Coverage Map

FR1: Epic 3 · 3.1 — create task (validated title)
FR2: Epic 3 · 3.1 — set due date
FR4: Epic 3 · 3.1 — complete / un-complete
FR5: Epic 3 · 3.1 — delete (immediate; no confirmation dialog in v1)
FR6: Epic 3 · 3.2 — deterministic ordering + list view (empty/overdue/completed states)
FR7: Epic 3 · 3.2 — basic error message on failure (downgraded)
FR8: Epic 2 · 2.1 — register (email+password, dup→409)
FR9: Epic 2 · 2.1 — login + persistent session (logout deferred)
FR10: Epic 2 · 2.2 — per-user isolation (401/404)

**v1 scope reduction (2026-06-02) — deferred/trimmed (see PRD §10):**
- FR3 (amend title/due date) — DEFERRED post-MVP (no in-place editing in v1)
- FR5 delete-confirmation dialog — DROPPED (delete remains, immediate)
- FR7 resilient error handling (input retention + optimistic rollback) — DOWNGRADED to a simple error message
- FR9 logout — DEFERRED post-MVP (session persists via cookie maxAge)

## Epic List

### Epic 1: Foundation & Running Skeleton
Stand up the containerized monorepo so every later story has a green, deployable
base to build on: web + api + Postgres orchestrated by Docker Compose, the Drizzle
schema + migrations, design tokens wired into Tailwind, and the full test harness
(Vitest + supertest + Playwright) running in CI. Delivers a "walking skeleton" —
the app boots, the API answers a health check against a real DB, and an empty
authenticated-shell renders — proving the whole stack is wired end to end.
**FRs covered:** (foundation — no user FRs directly)
**NFRs/Reqs:** NFR1, NFR5, NFR6; starter/setup; UX-DR1, UX-DR2 (token+theme infra)

### Epic 2: Account & Access (2 stories)
A user can create a private account, log in, stay logged in across browser restarts,
and trust that only they can ever see or touch their data. (v1 trim: explicit logout
deferred — sessions persist until the cookie expires.)
**FRs covered:** FR8, FR9 (login + persistent session), FR10
**NFRs/Reqs:** NFR2 (argon2, JWT cookie), NFR3 (auth validation); UX-DR3 (auth form), UX-DR9, UX-DR10
**Stories:** 2.1 Authentication (register + login + session) · 2.2 Route protection & per-user isolation

### Epic 3: Task Management (2 stories)
The core product: a logged-in user can capture tasks with due dates, complete/
un-complete them, delete them, and see their list ordered with empty/overdue/
completed states. (v1 trim: in-place editing deferred (FR3); delete is immediate,
no confirmation dialog; failures show a simple error message.)
**FRs covered:** FR1, FR2, FR4, FR5, FR6, FR7 (basic)
**NFRs/Reqs:** NFR3, NFR4 (basic); UX-DR4–DR7, DR9, DR11
**Stories:** 3.1 Manage tasks (create / due date / complete / delete) · 3.2 Task list, ordering & states

## Epic 1: Foundation & Running Skeleton

Stand up the containerized monorepo so every later story builds on a green, deployable base: web + api + Postgres via Docker Compose, the Drizzle schema + migrations, design tokens in Tailwind, and the full test harness running in CI. Delivers a walking skeleton proving the stack is wired end to end.

### Story 1.1: Scaffold the containerized monorepo

As a developer,
I want the monorepo and Docker Compose environment scaffolded,
So that every later story has a running, consistent base to build on.

**Acceptance Criteria:**

**Given** a clean checkout
**When** I run `docker compose up`
**Then** three services start — `web` (Vite dev server), `api` (Fastify), and `db` (postgres:17 on a named volume)
**And** the web app is reachable in a browser and the api responds to `GET /health` with 200 against a live DB connection
**And** npm workspaces resolve `web`, `api`, `shared`, and `e2e`, and `.env.example` documents every required variable (DB creds, JWT_SECRET, cookie config, ports).

### Story 1.2: Database schema and migrations

As a developer,
I want the `users` and `tasks` tables defined in Drizzle with migrations,
So that persistence exists and is reproducible across environments.

**Acceptance Criteria:**

**Given** the Drizzle schema for `users { id, email, password_hash, created_at }` and `tasks { id, user_id, title, due_date, completed, created_at }`
**When** the api container starts
**Then** drizzle-kit applies migrations and both tables exist with a uuid PK, the `tasks.user_id` FK, and the `idx_tasks_user_id` index
**And** re-running migrations is idempotent (no error, no duplicate objects)
**And** a round-trip integration test inserts and reads a row against a real test database.

### Story 1.3: Test harness and CI pipeline

As a developer,
I want Vitest, supertest/Fastify-inject, and Playwright wired with CI,
So that quality is built in from the first commit (NFR5).

**Acceptance Criteria:**

**Given** the monorepo
**When** I run the `test`, `test:api`, and `test:e2e` package scripts
**Then** each runner executes at least one passing sample test (unit, API-integration against a test DB, and a Playwright smoke test against the running app)
**And** a GitHub Actions workflow runs lint + unit + API-integration + E2E on every pull request
**And** the workflow fails the build if any suite fails.

### Story 1.4: Design tokens, theming, and app shell

As a developer,
I want DESIGN.md tokens in Tailwind v4 and a themed app shell,
So that all UI is built on the agreed visual system from the start (UX-DR1, UX-DR2).

**Acceptance Criteria:**

**Given** the DESIGN.md token set
**When** the web app loads
**Then** the tokens (colors light+dark, typography, spacing, radii) are available via the Tailwind v4 `@theme` and the app shell renders using them
**And** the theme follows the OS preference by default and a manual toggle switches light/dark, persisting the choice
**And** a placeholder list surface renders (no data/auth yet), proving the shell is wired.

## Epic 2: Account & Access

A user can create a private account, log in, stay logged in across browser restarts, and trust that only they can ever see or touch their data. (v1 trim: explicit logout deferred to post-MVP — sessions persist until the cookie expires.)

### Story 2.1: Authentication (register + login + session)

As a user,
I want to create an account and log in with email + password and stay logged in,
So that I have a private place for my tasks, reachable across my devices (FR8, FR9).

**Acceptance Criteria:**

**Given** the registration form and `POST /auth/register`
**When** I submit a valid email and a password of at least 8 characters
**Then** the account is created with the password stored as a salted argon2 hash (never plaintext), and a JWT is set in an httpOnly, Secure, SameSite=Lax cookie logging me in
**And** an already-registered email returns 409, and an invalid email or password under 8 characters is rejected with 400 (shared Zod schema), shown inline
**And** submitting correct credentials to `POST /auth/login` sets the JWT cookie and `GET /auth/me` returns my identity; incorrect credentials return a single generic "That email or password didn't work."
**And** the session persists across a browser restart via the cookie's maxAge. (Explicit logout is deferred to post-MVP.)

### Story 2.2: Route protection and per-user data isolation

As a user,
I want unauthenticated access blocked and my data scoped to me,
So that no one else can see or change my tasks (FR10, NFR2).

**Acceptance Criteria:**

**Given** the auth plugin and route guard
**When** an unauthenticated visitor opens a protected web route
**Then** they are redirected to `/login`, and any API request without a valid JWT cookie returns 401 (which clears client auth state)
**And** an authenticated request has the verified `user_id` injected, and every `/tasks` query is scoped to it
**And** a request for a task owned by another user (or nonexistent) returns 404, covered by an isolation integration test.

## Epic 3: Task Management

The core product: a logged-in user can capture tasks with due dates, complete/un-complete them, delete them, and see their list ordered with empty/overdue/completed states. (v1 trim: in-place editing deferred (FR3); delete is immediate, no confirmation dialog; failures show a simple error message rather than optimistic rollback + input retention.)

### Story 3.1: Manage tasks (create, due date, complete, delete)

As a logged-in user,
I want to add tasks with an optional due date, check them off, and delete them,
So that I can capture and clear what I need to do (FR1, FR2, FR4, FR5).

**Acceptance Criteria:**

**Given** the task input
**When** I type a title and press Enter
**Then** `POST /tasks` creates the task scoped to my `user_id` (title required, non-whitespace, ≤280 chars, else 400), it appears in the list, and an optional due date (any date, incl. past) may be set; the created task returns as camelCase JSON `{ id, title, dueDate, completed:false, createdAt }`
**And** tapping a task's checkbox toggles complete/un-complete via `PATCH /tasks/:id { completed }`, and the task re-sorts between the incomplete/completed groups
**And** deleting a task calls `DELETE /tasks/:id` and removes it immediately (no confirmation dialog in v1; 204); deleting a task that is not mine returns 404 (cross-user isolation), covered by an integration test
**And** the list reflects server state after each mutation (a simple error message is shown on failure — see Story 3.2 / FR7).

### Story 3.2: Task list, ordering, and states

As a logged-in user,
I want my tasks shown in a clear, deterministic order with empty/overdue/completed states,
So that I instantly see what matters and what's overdue (FR6, FR7-basic).

**Acceptance Criteria:**

**Given** `GET /tasks` returning only my tasks
**When** the list renders
**Then** order is deterministic: incomplete before completed; within each group by due date ascending, undated last; ties by createdAt (oldest first)
**And** with no tasks, the empty/first-run state shows "Nothing here yet." with a prominent add affordance
**And** an incomplete task whose due date is before today shows a quiet red date (local timezone, whole-day boundary; a task due today is not overdue until the next day), conveyed with a text/aria label too — never color alone; completed tasks stay visible with a muted strikethrough and are never shown red
**And** when any task operation fails, a simple clear error message is shown (no silent loss); the layout is a single responsive column, keyboard-navigable with a visible focus ring
**And** an end-to-end test covers create, complete, delete, empty state, and the error path.
