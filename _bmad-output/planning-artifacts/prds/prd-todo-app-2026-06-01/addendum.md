# todo-app PRD — Addendum

Technical and delivery depth that informs downstream architecture, epics/stories, and sprint planning. Not part of the PRD's requirements narrative.

## Architecture (for `bmad-create-architecture`)

**Stack:** Web SPA frontend + Fastify (Node) backend + SQLite. Boring-by-design; single-user-per-account, dozens of tasks, so scale/performance is a non-concern (no caching, indexing strategy, or load planning).

**Data model:**
```
Task { id, title, dueDate?, completed, createdAt, userId }
User { id, email, passwordHash, createdAt }
```
"Amend due date" and "complete" are both partial updates to a Task — no dedicated endpoints.

**REST contract:**
| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| GET | `/tasks` | List the authenticated user's tasks | No pagination (dozens). Scoped to `userId`. |
| POST | `/tasks` | Create | Body `{ title, dueDate? }`. Server stamps `id`, `createdAt`, `completed:false`, `userId`. |
| PATCH | `/tasks/:id` | Amend title/date OR toggle complete | Body: any subset of `{ title, dueDate, completed }`. |
| DELETE | `/tasks/:id` | Delete | 204. |

Auth endpoints (method TBD in architecture): register, login, logout/session. Every `/tasks` route is auth-protected and filters by `userId` — a user can never read or mutate another user's tasks. Unauthenticated requests → 401; requests for a task owned by another user or not present → 404 (existence is not revealed). Passwords stored as a salted hash (e.g. bcrypt/argon2), min length 8.

**Cross-cutting:** HTTPS required (data crosses the wire), server-side validation (title non-empty, valid date), hosting target TBD.

**Overdue computation:** Client computes "overdue" display state (red) from the server's raw `dueDate`; server stays dumb about presentation.

## Delivery method (D16)

Implementation is performed by AI agents working from the BMAD-generated specs. Each component is built spec-first.

## Component breakdown (for `bmad-create-epics-and-stories`)

| Component | Implementation | QA woven in |
|-----------|----------------|-------------|
| Project Setup | Scaffold frontend, backend, tests structure | Stand up Vitest/Jest + Playwright immediately; wire test commands into `package.json` |
| Backend | CRUD API + validation + error handling from specs | Integration test per endpoint as built; validate API contract via Postman MCP |
| Frontend | UI components + state management from specs | Component tests as built; Chrome DevTools MCP to debug/inspect during dev |
| E2E Tests | Cover all story user journeys | Playwright MCP for browser automation; cover create / complete / delete / empty state / error handling |

## Test tooling (D19, D20, D21)

- **Unit:** Vitest (or Jest) — store/reducer transitions, client overdue-boundary date logic (pin a fixed clock for determinism).
- **Integration / API:** supertest-style against a real test DB; assert persistence + status codes + field isolation; Postman MCP to validate contracts.
- **E2E:** Playwright (+ Playwright MCP) — one thin happy-path plus the required journeys; runs through the real network.
- **No load/perf/chaos testing** — single-user, dozens of tasks makes it theater.
- **Auth isolation test:** a user cannot read/mutate another user's tasks.

## Out of scope (v1)

Collaboration/sharing, recurring tasks, task notes/description, multi-device offline sync queue with conflict resolution, password reset + email verification, load/perf testing.
