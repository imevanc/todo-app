---
baseline_commit: NO_VCS
---

# Story 3.2: Task list, ordering, and states

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a logged-in user,
I want my tasks shown in a clear, deterministic order with empty/overdue/completed states,
so that I instantly see what matters and what's overdue (FR6, FR7-basic).

## Acceptance Criteria

(From epics.md → Epic 3 · Story 3.2)

1. **Given** `GET /tasks` returning only my tasks, **when** the list renders, **then** order is deterministic: **incomplete before completed**; within each group by **due date ascending, undated last**; ties broken by **`createdAt` (oldest first)**. Toggling complete/incomplete re-sorts the task between the two groups.
2. **And** with no tasks, the empty / first-run state shows **"Nothing here yet."** with a prominent add affordance ("Add your first task and give it a deadline.").
3. **And** an **incomplete** task whose `dueDate` is **before today** shows a quiet red date (computed in the **user's local timezone on whole-calendar-day boundaries** — a task due *today* is **not** overdue until the next day), conveyed with a **text/aria label too — never color alone** ("Overdue, was due {date}"); **completed** tasks stay visible with a **muted strikethrough** and are **never shown red**.
4. **And** when any task operation fails, a **simple clear error message** is shown (no silent loss); the layout is a **single responsive column (~640px)**, keyboard-navigable with a **visible focus ring**.
5. **And** an **end-to-end test** covers create, complete, delete, empty state, and the error path.

**Scope guardrail (v1 trim — read before coding):** This story is ordering + visual/empty/overdue/completed states + a simple error message. The following are **explicitly OUT of scope** (deferred per epics.md v1 trim and PRD §10):
- **NO optimistic updates / rollback** (UX-DR8) — Epic 3's UX scope is DR4–DR7, DR9, DR11 only. Keep the Story 3.1 **invalidate-on-settled** model; the failure UX is a *simple* message, not snapshot+rollback.
- **NO completion spring/motion** (UX-DR8) — checkbox stays instant; no `prefers-reduced-motion` work needed (no motion to gate).
- **NO delete-confirmation dialog** (dropped in v1) — delete stays immediate (already shipped in 3.1).
- **NO in-place title/date editing** (FR3 deferred) — the date chip is **display-only**, not tappable; due date is still set at creation only.
- **NO logout / pagination** — out of v1.

## Tasks / Subtasks

- [x] **Task 1 — Deterministic server-side ordering** (AC: #1)
  - [x] `api/src/routes/tasks.ts` → add an `ORDER BY` to the `GET /tasks` query so the API returns the canonical order; the client renders in returned order (no client re-sort). Use Drizzle:
    `.orderBy(asc(tasks.completed), asc(sql\`${tasks.dueDate} is null\`), asc(tasks.dueDate), asc(tasks.createdAt))`
    — `completed ASC` puts incomplete (false) first; `(due_date IS NULL) ASC` puts dated before undated (undated last) **within each group**; `due_date ASC` then `created_at ASC` finish it. Import `asc` and `sql` from `drizzle-orm` (alongside the existing `and, eq`).
  - [x] `api/src/routes/tasks.integration.test.ts` → add an **ordering** test: as one user, seed tasks out of order (e.g. a completed dated task, an incomplete undated task, two incomplete dated tasks with different due dates, plus two with the same due date created at different times), `GET /tasks`, and assert the returned `id` sequence matches the rule. (Reuse the existing two-user/cookie harness; clean up in `afterAll`.)
- [x] **Task 2 — Overdue computation utility (client-side, local tz)** (AC: #3)
  - [x] `web/src/lib/date.ts` → `todayLocalISO()` returns today's local date as `"YYYY-MM-DD"` (build from `getFullYear/getMonth/getDate`, zero-padded — **not** `toISOString()`, which is UTC and would mis-fire near midnight). `isOverdue(dueDate: string | null, completed: boolean): boolean` → `false` if `completed` or `dueDate == null`; otherwise `dueDate < todayLocalISO()` (lexical compare is correct for `YYYY-MM-DD`). Due **today** (`==`) is **not** overdue.
  - [x] `web/src/lib/date.unit.test.ts` → cover: due yesterday + incomplete → `true`; due today → `false`; due tomorrow → `false`; due-past but **completed** → `false`; `null` → `false`. Stub "today" by injecting a fixed reference date (give `isOverdue` an optional `today` param defaulting to `todayLocalISO()`, or use fake timers) so the test is deterministic.
- [x] **Task 3 — DateChip + TaskRow states** (AC: #3, #4)
  - [x] `web/src/features/tasks/components/DateChip.tsx` (new) — presentational, props `{ dueDate: string; completed: boolean }`. `small`/`rounded-sm`, subtle bg, `text-muted` normally. When `isOverdue(dueDate, completed)` → `text-overdue` **and** an accessible label: render the visible date plus an sr-only / `aria-label` "Overdue, was due {dueDate}" (color is never the only signal). **Display-only — not tappable** (FR3 editing deferred).
  - [x] `web/src/features/tasks/components/TaskRow.tsx` (modify) — render `DateChip` instead of the bare date span (only when `task.dueDate`); keep the completed `muted` + `line-through`. Ensure the checkbox and delete button have a **visible `accent` focus ring** (`focus-visible:ring-2 focus-visible:ring-accent`) and ≥44px touch targets; the checkbox already reports state via `aria-label`. Pass through `onError` from the toggle/delete mutations (see Task 5).
- [x] **Task 4 — EmptyState + list rendering** (AC: #2, #4)
  - [x] `web/src/features/tasks/components/EmptyState.tsx` (new) — centered, `display` heading "Nothing here yet." + one `muted` line "Add your first task and give it a deadline." (microcopy verbatim, UX-DR10). The `AddTaskInput` at the top of the page **is** the add affordance — keep it rendered above the empty state.
  - [x] `web/src/features/tasks/TaskListPage.tsx` (modify) — when the query has loaded and `tasks.length === 0` → render `EmptyState` (instead of an empty `<ul>`). Otherwise render the list **in server order**. Optional: when non-empty and **all** tasks are completed, show a gentle "All clear. Nice." line above the rows (UX-DR `[ASSUMPTION]`, optional). Keep the single centered column (~640px, already in place) and the `isError`/`isPending` branches.
- [x] **Task 5 — Simple error surface (toast) + mutation reconciliation** (AC: #4; resolves the Story 3.1 deferred "silent toggle/delete failures")
  - [x] `web/src/components/ErrorToast.tsx` + a tiny `ToastContext` (new) — a **non-blocking** toast: bottom of the viewport, `surface` + soft shadow, `small`/`caption` text, **auto-dismiss ~5s + a manual close button**, `role="status"` / `aria-live="polite"`. A `ToastProvider` (mounted once in `web/src/App.tsx` or `main.tsx`) exposes `useToast().showError(message)`. Keep it minimal — this is the "simple error message," **not** the optimistic ErrorToast pattern.
  - [x] `web/src/features/tasks/useTasks.ts` (modify) — change the toggle/delete/create mutations from `onSuccess: invalidate` to **`onSettled: () => qc.invalidateQueries({ queryKey: ["tasks"] })`** so the list reconciles to server truth **even on error** (kills the ghost-row case flagged in the 3.1 review). Do not add `onMutate`/optimistic snapshots (deferred).
  - [x] `web/src/features/tasks/components/TaskRow.tsx` (modify) — call the toggle/delete mutations with an `onError` that fires `showError("Couldn't save — try again.")` (microcopy UX-DR10). `AddTaskInput` keeps its existing inline error (already shows a message); optionally also route it through the toast for consistency.
- [x] **Task 6 — Tests (frontend unit + E2E) + verify** (AC: all)
  - [x] web unit: `EmptyState` renders the microcopy; `DateChip`/`TaskRow` shows `text-overdue` + the "Overdue, was due …" label for a past-due **incomplete** task and **not** for a completed or due-today task; `ErrorToast` renders a passed message and the close button removes it. Keep light.
  - [x] `e2e/specs/tasks.spec.ts` (new) — a full journey against the running stack: register a fresh user via the UI → land on the **empty state** ("Nothing here yet.") → add a task (appears) → complete it (strikethrough/muted, re-sorts below) → delete it (removed) → **error path**: `page.route('**/tasks**', …)` to force a `500` on a create/toggle, assert the **"Couldn't save — try again."** toast appears and the row/data is not silently lost. Keep within the 30s Playwright timeout; reuse `RegisterPage`/`LoginPage`.
  - [x] Verify: `npm run lint` clean; `npm test` green; `npm run test:api` green (incl. the new ordering test); `docker compose up --build` → register → add/complete/delete works against the real api and ordering/overdue/empty render correctly; `/health` 200; `npm run test:e2e` passes.

### Review Findings

_Adversarial code review 2026-06-02 (Blind Hunter + Edge Case Hunter + Acceptance Auditor). All 5 ACs verified met, no deferred-scope leakage. 4 patch, 3 deferred, 13 dismissed as noise._

- [x] [Review][Patch] Ordering has no final tiebreaker on equal `createdAt` → nondeterministic within a same-timestamp group [api/src/routes/tasks.ts] — FIXED: added `asc(tasks.id)` as the final `orderBy` key for a total, stable order.
- [x] [Review][Patch] Toast auto-dismiss timer never cleared on unmount → setState-after-unmount / timer leak [web/src/components/ToastContext.tsx] — FIXED: added an unmount `useEffect` cleanup clearing the pending timer.
- [x] [Review][Patch] Error toast a11y + repeat-announce [web/src/components/ErrorToast.tsx, ToastContext.tsx] — FIXED: toast is now `role="alert"` / `aria-live="assertive"`; the provider keys the toast by an incrementing nonce so an identical consecutive message remounts and re-announces.
- [x] [Review][Patch] CORS `methods` dropped `HEAD` (and omits `OPTIONS`) vs the prior default [api/src/plugins/cors.ts] — FIXED: methods are now `["GET","HEAD","OPTIONS","POST","PATCH","DELETE"]`.
- [x] [Review][Defer] Rapid toggle→delete `onSettled` refetch race can briefly resurrect a row [web/src/features/tasks/useTasks.ts] — deferred: the proper fix is optimistic updates + `cancelQueries`, which is explicitly out of v1 scope (UX-DR8 / PRD §10). Low probability; reconciles on the next interaction.
- [x] [Review][Defer] `WEB_ORIGIN` unset in production silently defaults to `http://localhost:5173` [api/src/plugins/cors.ts] — deferred, pre-existing Epic-2 design. Add fail-fast on a missing origin in production (mirroring the `JWT_SECRET` guard) in a deployment/hardening story.
- [x] [Review][Defer] Overdue styling not re-evaluated across local midnight while the page stays open [web/src/features/tasks/components/DateChip.tsx] — deferred; would need a day-boundary timer. Negligible for v1 (the computation itself is calendar-correct); the chip restyles on the next render.

## Dev Notes

### Architecture compliance (authoritative)
- **Ordering rule (FR6 / UX-DR7):** incomplete before completed → within group by `dueDate` ASC, **undated last** → ties by `createdAt` oldest first. Implement **server-side** in `GET /tasks` (deterministic + integration-testable). The SQL ordering is timezone-free (pure date-string + boolean compare); **overdue is a separate, client-side concern.** [Source: epics.md#Story 3.2; architecture.md#Format Patterns "Overdue is computed client-side… never stored"]
- **Overdue (UX-DR5):** incomplete + `dueDate < today` in **local tz**, **whole-calendar-day** boundary — due *today* is not overdue until the next day. Never on completed tasks; never on undated tasks. Convey with **text/aria, not color alone** (UX-DR9). [Source: EXPERIENCE.md#State Patterns, #Accessibility Floor]
- **Completed (UX-DR6):** stays visible, `muted` + strikethrough, sorts below incomplete, **never red.** (Strikethrough already shipped in 3.1's `TaskRow`.)
- **Error handling (FR7-basic / NFR4):** v1 is a **simple clear error message, no silent loss** — a lightweight non-blocking toast. **Optimistic `onMutate`/rollback (the architecture's "optimistic mutation shape") is explicitly deferred** (UX-DR8 is not in Epic 3 scope; PRD §10). Use `onSettled` invalidate for reconciliation. [Source: epics.md v1 trim lines 80–84 + Story 3.2 AC; architecture.md#Communication Patterns]
- **State management:** server state via **TanStack Query only**; query key `["tasks"]`; mutations invalidate `["tasks"]`; updates immutable. UI-only state (toast open) via React `useState`/context, never in Query. [Source: architecture.md#Communication Patterns]
- **Naming/format:** snake_case DB ↔ camelCase JSON; `dueDate` is `"YYYY-MM-DD"` string or `null`; responses are bare resources/arrays; errors `{ error, message }`; status codes 200/201/204/400/401/404. [Source: architecture.md#Naming/Format Patterns]
- **Tokens (already wired, Story 1.4 — `web/src/index.css` `@theme`):** use the generated utilities `bg-background bg-surface border-border text-text text-muted text-accent text-overdue text-success bg-accent text-accent-contrast rounded-sm rounded-md rounded-lg`. Dark mode = `.dark` class on `<html>` (handled by `useTheme`). Do **not** hardcode hex. [Source: web/src/index.css, DESIGN.md]
- **Responsive (UX-DR11):** one centered column ~640px (already in `TaskListPage`); row actions hover-revealed on desktop / always-visible on touch; ≥44px touch targets; no swipe.

### Files being MODIFIED (read first; preserve)
- `api/src/routes/tasks.ts` — **current:** owner-scoped GET/POST/PATCH/DELETE; `GET /tasks` returns `db.select().from(tasks).where(eq(userId))` in server order. **Change:** add `.orderBy(...)` to the GET only. **Preserve** owner-scoping, the `toPublic` mapper, and the 404/204 behavior.
- `api/src/routes/tasks.integration.test.ts` — **current:** create/list/toggle/delete + 400 + cross-user 404 + 401. **Change:** add an ordering test. Preserve the existing tests + cleanup.
- `web/src/features/tasks/useTasks.ts` — **current:** `useTasks` query + create/toggle/delete mutations using `onSuccess: invalidate`. **Change:** switch to `onSettled: invalidate`. Preserve query key + mutationFns.
- `web/src/features/tasks/components/TaskRow.tsx` — **current:** checkbox toggle + delete + title + bare `{task.dueDate}` span; completed strikethrough. **Change:** swap the date span for `DateChip`; add focus-ring/touch-target classes; wire `onError → showError`. Preserve toggle/delete behavior.
- `web/src/features/tasks/TaskListPage.tsx` — **current:** header + theme toggle, `AddTaskInput`, `isError`/`isPending`/list branches. **Change:** empty-state branch + optional all-clear; render in server order. **Preserve** the header, theme toggle, and the error/pending branches.
- `web/src/App.tsx` (or `main.tsx`) — **change:** wrap the tree in `ToastProvider` so `useToast` is available. Preserve routing + `RequireAuth`/`RedirectIfAuthed`.

### NEW files
- `web/src/lib/date.ts` (+ `date.unit.test.ts`)
- `web/src/features/tasks/components/DateChip.tsx`
- `web/src/features/tasks/components/EmptyState.tsx`
- `web/src/components/ErrorToast.tsx` (+ `ToastContext`/`ToastProvider`)
- `e2e/specs/tasks.spec.ts`
- frontend unit tests (extend `web/src/features/tasks/tasks.unit.test.tsx` or add focused files)

### Previous-story learnings (Epic 3 · Story 3.1 — just completed)
- **Patterns to reuse exactly:** `apiFetch` (credentialed, throws `ApiError`); `{ preHandler: [app.authenticate] }` → `request.user.id`; integration tests register two users and capture each cookie via `app.inject` `res.cookies`, clean up rows in `afterAll`; the `date` column returns a `"YYYY-MM-DD"` string (not a Date), `createdAt` (timestamp) returns a Date → `.toISOString()`.
- **Code-review outcomes carried in:** 3.1 now validates `dueDate` with `z.string().date()` (impossible dates → 400) and guards `AddTaskInput` against Enter double-submit — don't regress these.
- **Deferred items this story CLOSES:** (a) "silent toggle/delete failures / ghost rows" → Task 5 adds the simple error toast + `onSettled` invalidate; (b) "non-deterministic `GET /tasks` ordering" → Task 1 adds the `ORDER BY`. (See `deferred-work.md` → "Deferred from: code review of story 3.1".)
- **Still deferred (do NOT pull in):** `apiFetch` 204/empty-body type soundness; CSRF posture (mitigated by `SameSite=Lax`); pagination.
- **Test infra:** web = Vitest + jsdom + Testing Library, wrap in `QueryClientProvider` (+ `MemoryRouter` if routing, + `ToastProvider` where the toast is used); `matchMedia` stubbed in `test-setup.ts`. API integration named `*.integration.test.ts` (run by `test:api`, Postgres service). e2e runs against the docker compose stack (no `webServer` in `playwright.config.ts`).

### Latest tech
- No new dependencies expected (Drizzle, TanStack Query, Tailwind v4, Playwright all in place). Drizzle `asc()` + `sql` template for the `is null` ordering term. TanStack Query `onSettled` for reconcile-on-settle. If a toast genuinely needs a lib, **HALT** rather than adding one — a ~40-line context + component is sufficient.
- `prefers-reduced-motion` is **not** required (no completion motion in scope per the trim).

### Testing standards summary (NFR5 — right-sized)
- **High value:** the API **ordering** integration test (deterministic order is the headline AC) and the **overdue** boundary unit test (today vs yesterday vs completed — the classic off-by-one). Cover these thoroughly.
- **Light:** EmptyState/DateChip/ErrorToast render tests.
- **E2E:** one journey covering create / complete / delete / empty state / **error path** (route-intercepted 500 → toast). This is the AC-required journey; keep it minimal and stable.

### Project Structure Notes
- New presentational components live under `web/src/features/tasks/components/` (DateChip, EmptyState) except the cross-feature `ErrorToast` → `web/src/components/`. The date util → `web/src/lib/date.ts` (matches `lib/` for utilities). All consistent with architecture.md#Structure Patterns.
- No DB schema change (the `tasks` table already has everything needed). No new API routes (ordering is a tweak to the existing GET).

### References
- [Source: epics.md#Epic 3 · Story 3.2] · [Source: epics.md FR Coverage Map (FR6, FR7-basic) + v1 trim lines 80–84]
- [Source: architecture.md#Implementation Patterns & Consistency Rules — Naming/Format/Communication/Process Patterns]
- [Source: ux-designs/…/DESIGN.md — tokens, dateChip/emptyState/errorToast/taskRow visual specs]
- [Source: ux-designs/…/EXPERIENCE.md — State Patterns, Interaction Primitives (Ordering), Accessibility Floor, Voice/Microcopy, Key Flows 2/3/5]
- [Source: 3-1-manage-tasks.md — task routes, useTasks, TaskRow/TaskListPage, integration harness, code-review deferrals] · [Source: web/src/index.css — `@theme` token utilities]

## Dev Agent Record

### Agent Model Used

claude-opus-4-8[1m] (Amelia / dev-story)

### Debug Log References

- `npm run lint` — clean.
- `npm test` — web 20/20 (incl. date util, DateChip overdue, EmptyState, ErrorToast), api unit 5/5.
- `npm run test:api` — 12/12 (added the **ordering** test and a **CORS-preflight** regression test).
- `docker compose up -d --build` — full stack healthy; `/health` 200; web 200.
- `npm run test:e2e` — 6/6 (added the create→complete→delete→empty journey + the error-toast path).
- **Two latent Epic-2 bugs surfaced by the browser-driven E2E and fixed** (see Completion Notes): CORS preflight blocked PATCH/DELETE; `apiFetch` sent `Content-Type: application/json` on body-less requests → Fastify 400 on DELETE.

### Completion Notes List

All 5 ACs implemented and verified end-to-end against the rebuilt Docker stack.

- **AC1 — ordering:** server-side `ORDER BY asc(completed), asc(due_date IS NULL), asc(due_date), asc(created_at)` in `GET /tasks`; client renders in returned order; toggling re-sorts via `onSettled` refetch. Integration test asserts the exact id sequence. (Also closes the 3.1 review deferral on non-deterministic GET order.)
- **AC2 — empty state:** `EmptyState` ("Nothing here yet." + add line) when the loaded list is empty; `AddTaskInput` stays above it.
- **AC3 — overdue/completed:** `isOverdue` (local tz, whole-day boundary, due-today-not-overdue) drives `DateChip` red text **plus** an sr-only "Overdue, was due {date}" label (never color alone); completed tasks keep muted strikethrough, never red.
- **AC4 — error + layout:** non-blocking `ErrorToast` ("Couldn't save — try again.") via `ToastProvider`/`useToast`, fired from `TaskRow` toggle/delete `onError`; `onSettled` invalidate reconciles the list (closes the 3.1 "silent toggle/delete failure / ghost row" deferral). Visible `accent` focus rings + ≥44px row target; single ~640px column retained.
- **AC5 — E2E:** `e2e/specs/tasks.spec.ts` covers create / complete / delete / empty state / error path.
- **Scope honored:** no optimistic updates/rollback, no completion motion, no confirm dialog, no inline editing — all deferred per the v1 trim.
- ⚠️ **Two latent Epic-2 defects found and fixed (required for the feature to work in a browser; never caught before because 3.1 exercised toggle/delete only via curl, which bypasses CORS and doesn't set Content-Type):**
  1. **CORS** — `@fastify/cors` defaulted to `GET,HEAD,POST`, so the browser preflight blocked task PATCH/DELETE. Added explicit `methods: ["GET","POST","PATCH","DELETE"]` in `api/src/plugins/cors.ts`; added an `app.inject` preflight regression test.
  2. **apiFetch** — it set `Content-Type: application/json` on every request; a body-less DELETE then hit Fastify's empty-JSON-body parser → 400. Fixed `web/src/lib/api.ts` to send the header only when a body is present.

### File List

**New:**
- `web/src/lib/date.ts` · `web/src/lib/date.unit.test.ts`
- `web/src/features/tasks/components/DateChip.tsx`
- `web/src/features/tasks/components/EmptyState.tsx`
- `web/src/components/ErrorToast.tsx`
- `web/src/components/ToastContext.tsx`
- `e2e/specs/tasks.spec.ts`

**Modified:**
- `api/src/routes/tasks.ts` (server-side `ORDER BY` on `GET /tasks`)
- `api/src/routes/tasks.integration.test.ts` (ordering test + CORS-preflight regression test)
- `api/src/plugins/cors.ts` (allow PATCH/DELETE — fix)
- `web/src/lib/api.ts` (Content-Type only when a body is sent — fix)
- `web/src/features/tasks/useTasks.ts` (`onSuccess` → `onSettled` invalidate)
- `web/src/features/tasks/components/TaskRow.tsx` (DateChip, focus ring/touch target, `onError` → toast)
- `web/src/features/tasks/TaskListPage.tsx` (empty-state branch, all-clear line, ordered render)
- `web/src/App.tsx` (wrap in `ToastProvider`)
- `web/src/features/tasks/tasks.unit.test.tsx` (ToastProvider wrap + DateChip/EmptyState/ErrorToast tests)

### Change Log

| Date | Change |
|------|--------|
| 2026-06-02 | Implemented Story 3.2: server-side deterministic ordering, overdue util + DateChip, EmptyState, simple ErrorToast + `onSettled` reconcile. Fixed two latent Epic-2 defects surfaced by the browser E2E (CORS methods; apiFetch Content-Type on body-less requests). lint + unit (25) + integration (12) + e2e (6) all green. Status → review. |
| 2026-06-02 | Code review (3 adversarial layers): all 5 ACs verified met. Applied 4 patches — `asc(tasks.id)` ordering tiebreaker; toast unmount cleanup; toast `role=alert`/assertive + re-announce nonce; CORS HEAD/OPTIONS restored. 3 findings deferred (logged), 13 dismissed. Re-ran lint + unit + integration + e2e — all green. Status → done. |
