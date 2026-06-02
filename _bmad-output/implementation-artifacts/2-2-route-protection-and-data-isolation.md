---
baseline_commit: NO_VCS
---

# Story 2.2: Route protection and per-user data isolation

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a user,
I want unauthenticated access blocked and my data scoped to me,
so that no one else can see or change my tasks (FR10, NFR2).

## Acceptance Criteria

(From epics.md → Epic 2 · Story 2.2)

1. **Given** the route guard, **when** an unauthenticated visitor opens a protected web route (`/`), **then** they are redirected to `/login`; an already-authenticated visitor who opens `/login` or `/register` is redirected to `/`.
2. **And** any API request without a valid JWT cookie returns **401** (the `authenticate` guard from Story 2.1), and a 401 from any API call **clears client auth state** so the guard redirects to `/login`.
3. **And** the server-side **owner-scoping mechanism** is established: an authenticated request exposes the verified `user_id` (`request.user.id`), and the convention is documented for Epic 3 so every task query is scoped to it (cross-user/nonexistent → **404**, not 403).

**Scope guardrail / known dependency:** No task routes or task UI exist yet (Epic 3). Therefore the **cross-user 404 on a task resource is verified in Epic 3** (Story 3.1/3.2), where the resource exists — this story delivers the *mechanism* (`request.user.id` + documented owner-scoped query convention) and proves protection via the auth-guarded routes. NO logout (deferred, PRD §10), NO task CRUD, NO new backend endpoints beyond what 2.1 shipped.

## Tasks / Subtasks

- [x] **Task 1 — Frontend route guard** (AC: #1)
  - [x] `web/src/features/auth/RequireAuth.tsx` — uses `useSession()`; while `isPending` render a minimal placeholder (no flash); if no session → `<Navigate to="/login" replace />`; else render children/`<Outlet/>`
  - [x] `web/src/features/auth/RedirectIfAuthed.tsx` — if a session exists → `<Navigate to="/" replace />`; else render children (wraps `/login`, `/register`)
  - [x] `web/src/App.tsx` — wrap `/` element in `RequireAuth`; wrap `/login` + `/register` in `RedirectIfAuthed`
- [x] **Task 2 — 401 clears client auth state** (AC: #2)
  - [x] `web/src/lib/api.ts` — throw a typed `ApiError` carrying `status` (keep the `{error,message}` message)
  - [x] `web/src/lib/queryClient.ts` — a global `QueryCache`/`MutationCache` `onError` that, on `status === 401`, sets `["auth","me"]` to `null` (so `RequireAuth` redirects). Avoid import cycles (define the cache handler where the client is created)
  - [x] Confirm `useSession` still returns `null` (not error) for the `/auth/me` 401 path so first-load redirect is clean
- [x] **Task 3 — Server owner-scoping mechanism + convention** (AC: #3)
  - [x] Confirm `app.authenticate` (Story 2.1) is the standard guard; add a tiny typed accessor if helpful (e.g. `request.user.id` is already typed via the `@fastify/jwt` module augmentation)
  - [x] Document the owner-scoping convention in code (a short comment/README note in `api/src/routes/`): every task route MUST use `{ preHandler: [app.authenticate] }` and scope queries with `eq(tasks.userId, request.user.id)`; a row not owned by the user (or missing) returns **404** (never 403 — don't disclose existence). Epic 3 task routes + their isolation tests implement/verify this.
- [x] **Task 4 — Tests** (AC: #1, #2)
  - [x] web unit `RequireAuth.unit.test.tsx` — unauthenticated (session null) renders a redirect to `/login`; authenticated (seed `["auth","me"]` in a QueryClient) renders the protected child. `RedirectIfAuthed` mirror test.
  - [x] e2e `auth.spec.ts` — visiting `/` while unauthenticated lands on `/login` (login form visible). (Stack up; no cookie.)
  - [x] API 401-without-cookie is already covered by Story 2.1's `auth.integration.test.ts` (`/auth/me` → 401) — reference, don't duplicate. Cross-user 404 test: DEFERRED to Epic 3 (noted in epics FR map).
- [x] **Task 5 — Verify** (AC: all)
  - [x] `npm run lint` clean; `npm test` green (incl. new guard tests); `docker compose up --build` → visiting `/` unauthenticated redirects to `/login`; after login, `/` renders; `/health` still 200; `npm run test:e2e` passes

### Review Findings (code review 2026-06-02)

Clean PASS — the Acceptance Auditor confirmed all of 2.2's ACs and no findings landed on 2.2's own files (guards, queryClient 401-clear, owner-scoping convention). The auth findings from this review pass are tracked against Story 2.1 (its files). Dismissed/deferred items from 2.1's review apply to the shared auth layer.

## Dev Notes

### Architecture compliance (authoritative)
- **Authorization / isolation** [Source: architecture.md#Authentication & Security; FR10/NFR2]: every protected API request reads `user_id` from the verified JWT and scopes all queries to it; cross-user or unknown resource → **404** (no existence disclosure); missing/invalid token → **401**.
- **Frontend** [Source: architecture.md#Frontend Architecture; EXPERIENCE.md]: a route guard redirects unauthenticated users to `/login`; a 401 from any call clears auth and redirects. TanStack Query holds the session (`["auth","me"]`).

### Files being MODIFIED (read first; preserve)
- `web/src/App.tsx` — **current (Story 2.1):** `<Routes>` with `/login`,`/register`,`/` (HomeShell). **Change:** wrap `/` in `RequireAuth`, wrap `/login`+`/register` in `RedirectIfAuthed`. **Preserve** HomeShell + the theme toggle.
- `web/src/lib/api.ts` — **current:** throws `Error(message)` on non-2xx. **Change:** throw an `ApiError extends Error { status: number }`; keep the message extraction. **Preserve** `credentials:"include"` + JSON handling.
- `web/src/lib/queryClient.ts` — **current:** `new QueryClient({ retry:false, refetchOnWindowFocus:false })`. **Change:** add a `QueryCache`/`MutationCache` with `onError` clearing the session on 401. **Preserve** the existing defaults.
- `web/src/features/auth/useAuth.ts` — **read only;** `useSession` already swallows 401 → null. Keep.
- `api/src/plugins/auth.ts`, `api/src/routes/auth.ts` — **read only;** `app.authenticate` + `request.user.id` already exist (Story 2.1). 2.2 documents the scoping convention; no endpoint changes.

### Previous-story learnings (2.1 + Epic 1)
- `useSession()` (`web/src/features/auth/useAuth.ts`) returns `PublicUser | null` (null on 401). `RequireAuth` keys off `data`/`isPending`.
- The api guard `app.authenticate` returns `401 { error:"unauthorized", message:"Authentication required." }` — already integration-tested in `auth.integration.test.ts` (no-cookie → 401). Reuse, don't rebuild.
- React Router v7 (`Navigate`, `Outlet`, `useNavigate`) + TanStack Query v5 are installed (2.1). No new deps expected — if a guard needs none, do NOT add libraries (HALT only if something genuinely missing).
- web tests: Vitest + jsdom + Testing Library; `matchMedia` stubbed in `test-setup.ts`; wrap router-using components in `MemoryRouter` and Query-using ones in a `QueryClientProvider`. Seed session state with `queryClient.setQueryData(["auth","me"], user)`.
- e2e (`e2e/specs/`) runs against the compose stack; Playwright config has `baseURL` = web. A no-cookie visit to `/` exercises the guard. Keep e2e to the one protection path.
- Lint (ESLint 9) is CI-gated — new TSX must lint clean.

### Testing standards summary
- Unit: guard redirect logic (the high-value behavior) — unauthenticated→/login, authenticated→child; mirror for RedirectIfAuthed.
- e2e: one protection assertion (`/` → `/login` when unauthenticated).
- Do NOT duplicate 2.1's api 401 test. Cross-user 404 isolation test is Epic 3's (resource-dependent) — explicitly out of scope here.
- Right-sized per NFR5.

### Project Structure Notes
- New: `web/src/features/auth/{RequireAuth.tsx, RedirectIfAuthed.tsx}` (+ unit tests), `e2e/specs/auth.spec.ts`.
- Modified: `web/src/App.tsx`, `web/src/lib/api.ts`, `web/src/lib/queryClient.ts`.
- No new `api/` endpoints; the task routes that consume the scoping convention are Epic 3.

### References
- [Source: epics.md#Epic 2 · Story 2.2] · [Source: epics.md FR Coverage Map (FR10) + v1 scope note]
- [Source: architecture.md#Authentication & Security, #Frontend Architecture]
- [Source: 2-1-authentication.md] (useSession, app.authenticate, api client, App routes — all to build on)

## Dev Agent Record

### Agent Model Used

claude-opus-4-8 (1M context)

### Debug Log References

Local verification (Node 24; Docker stack):
- web `tsc --noEmit` exit 0; `npm run lint` clean.
- `npm test` → web 8 (App login-route, theme×3, register-validation, **3 guard tests**) + api unit 5 — all pass.
- `docker compose up --build` → `/health` 200; `npm run test:e2e` → **4 pass**: login served at `/` when unauthenticated, `/`→`/login` redirect, register-link nav, api health. Torn down.

### Completion Notes List

- Frontend route guard: `RequireAuth` (redirect → /login when no session) wraps `/`; `RedirectIfAuthed` (→ / when authed) wraps `/login` + `/register` (AC1).
- 401 clears client auth: `api.ts` now throws a typed `ApiError(status)`; `queryClient` has `QueryCache`/`MutationCache` `onError` that clears `["auth","me"]` on a 401 so the guard redirects (AC2). The api `authenticate` guard (Story 2.1) already returns 401 without a cookie.
- Server owner-scoping convention documented in `api/src/routes/README.md` for Epic 3 task routes (guard + `eq(tasks.userId, request.user.id)`; cross-user/nonexistent → 404 not 403) (AC3 mechanism).
- **Regression handled (from adding the guard):** `/` is now auth-gated, so the prior `App.unit.test` (asserted the shell at `/`) and the e2e smoke (`web shell renders`) were updated — App test now asserts the login page at `/login`; smoke asserts the login redirect. HomeShell content is no longer unit-asserted (it's behind auth and is a placeholder Epic 3 replaces).
- **Scope held:** cross-user 404 isolation TEST deferred to Epic 3 (no task resource yet); no task routes/UI; no logout. No new dependencies.

### File List

- `web/src/features/auth/RequireAuth.tsx` — NEW
- `web/src/features/auth/RedirectIfAuthed.tsx` — NEW
- `web/src/features/auth/auth-guards.unit.test.tsx` — NEW (3 guard tests)
- `web/src/lib/api.ts` — MODIFIED (typed `ApiError`)
- `web/src/lib/queryClient.ts` — MODIFIED (QueryCache/MutationCache 401 → clear session)
- `web/src/App.tsx` — MODIFIED (wrap `/` in RequireAuth; `/login`+`/register` in RedirectIfAuthed)
- `web/src/App.unit.test.tsx` — MODIFIED (login-route smoke; stubbed 401 fetch)
- `e2e/specs/smoke.spec.ts` — MODIFIED (root now shows login)
- `e2e/specs/auth.spec.ts` — NEW (redirect + register-link nav)
- `api/src/routes/README.md` — NEW (owner-scoping convention for Epic 3)
- (generated, gitignored) `package-lock.json`, `node_modules/`

### Change Log

- 2026-06-02: Implemented route protection & isolation mechanism (Story 2.2) — RequireAuth/RedirectIfAuthed guards, 401-clears-session, documented owner-scoping convention. 5 tasks complete; AC1/AC2 verified (unit 13 total, e2e 4); AC3 mechanism in place (cross-user 404 test deferred to Epic 3). Updated App test + e2e smoke for the new guard. Status: review.
- 2026-06-02: Code review — clean PASS (Auditor confirmed all ACs; no findings on 2.2's own files; auth findings tracked on Story 2.1). Status: done.
