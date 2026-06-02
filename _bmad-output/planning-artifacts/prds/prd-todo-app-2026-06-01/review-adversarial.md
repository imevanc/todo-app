# Adversarial Review — todo-app PRD (2026-06-01)

Reviewer stance: skeptical, proportional to a lean single-user personal todo app at small-launch rigor. Findings are tagged Critical / High / Medium / Low with location and a concrete fix or the precise clarification needed.

---

## Critical

### C1 — Empty/whitespace title behavior is contradictory and underspecified
- **Location:** FR1 (line 51), NFR3 (line 76), addendum REST `PATCH /tasks/:id` (line 21).
- **Problem:** NFR3 says the server validates "non-empty title," but nothing defines what "non-empty" means. Is `"   "` (whitespace) valid? The PATCH contract accepts "any subset of `{ title, dueDate, completed }`" — so what happens if a PATCH sends `title: ""`? FR1 only says a user *can* create a task with a title; it never states title is *required*, yet NFR3 implies it is. An AI agent could reasonably (a) trim and reject empty, (b) reject empty but allow whitespace, or (c) treat missing title in PATCH as "no change" while treating empty-string title as a clearing operation. These produce different code and different tests.
- **Fix:** State explicitly: "Title is required and must be non-empty after trimming leading/trailing whitespace; max length N. On create, a missing/empty/whitespace-only title returns 400. On PATCH, an absent `title` key = no change; a present `title` that is empty/whitespace = 400 (cannot clear a title)." Pick N (e.g., 500 chars) so the validation test is writable.

### C2 — FR9 / NFR2 isolation is testable in spirit but the failure response is unspecified
- **Location:** FR9 (line 61), NFR2 (line 75), addendum lines 24 & 49.
- **Problem:** "A user can never read or mutate another user's tasks" — but the contract never says *how* a cross-user access attempt fails. When User A does `GET/PATCH/DELETE /tasks/:id` where `:id` belongs to User B, does the server return 404 (hide existence), 403 (forbidden, leaks existence), or 401? This is a real decision: 403 leaks that the id exists; 404 is the safer default. Without it, the "auth isolation test" (line 49) cannot assert a status code, so two agents will write contradictory tests.
- **Fix:** Specify: "Accessing a task not owned by the authenticated user returns **404** (treated as not found; existence is not leaked) for GET/PATCH/DELETE. Unauthenticated requests to any `/tasks` route return **401**." This makes both the isolation test and the auth-guard test concrete.

---

## High

### H1 — Completed-task overdue styling is an unresolved contradiction between sections
- **Location:** UX "Overdue" (line 68) vs. "Completed" (line 69); UJ-3 (line 42).
- **Problem:** Overdue says a past-due task shows a red date and sorts to the top. Completed says completed tasks stay visible with strikethrough. What about a task that is **both completed and past its due date**? Does it still show red and sort to the top, or does completion suppress overdue styling/sorting? This is exactly the kind of edge case that bites: the most common real scenario is "I finished it late." Leaving it unstated guarantees inconsistent implementation.
- **Fix:** Add a rule: "Completed tasks are never styled overdue (no red date) and never sort to the top regardless of due date — completion takes precedence over overdue. [or the opposite]. Completed tasks sort [below active tasks / inline by due date with strikethrough]." Decide and state it.

### H2 — Ordering spec is internally inconsistent (FR6 vs. UX vs. completed-task placement)
- **Location:** FR6 (line 56), UX "Overdue" (line 68), UX "Ordering" (line 70), UX "Completed" (line 69).
- **Problem:** Three ordering statements that don't fully compose:
  1. FR6: ordered by due date, undated pooled at bottom.
  2. UX Overdue: "overdue items sort to the top."
  3. UX Ordering: "due date ascending; undated at the bottom."
  Overdue items already *are* the earliest due dates, so "sort to the top" is either redundant with ascending order or implies a separate overdue *bucket* pinned above everything. And neither FR6 nor Ordering says where **completed** tasks go in the sort, nor how ties (same due date) break, nor where undated-completed tasks land. An agent cannot produce a deterministic, testable sort from this.
- **Fix:** Give one canonical, total ordering, e.g.: "Sort active tasks by dueDate ascending (overdue therefore naturally first); undated active tasks after all dated active tasks; completed tasks last, ordered by [createdAt desc]. Ties on dueDate break by createdAt ascending." Remove the redundant "sort to the top" phrasing or define the overdue bucket explicitly.

### H3 — Past due dates: allowed on create AND on amend?
- **Location:** FR2 (line 52), FR3 (line 53), NFR3 (line 76), addendum "valid date" (lines 26, 46).
- **Problem:** The whole overdue feature only makes sense if a due date can be in the past (you become overdue by the clock passing your date). But "valid date" in NFR3/addendum is ambiguous — an agent could interpret "valid" as "not in the past" and reject backdated tasks, breaking the overdue scenario. Conversely, does amending (FR3) to a *past* date immediately render a task overdue? That should be allowed but isn't stated. Also: can you clear a due date (set an existing dueDate back to null) via amend? FR3 says "amend," the data model marks `dueDate?` optional, but un-setting isn't called out.
- **Fix:** State: "A due date may be any valid calendar date, including in the past (used to backfill or mark already-late items). 'Valid' means a parseable date in the expected format — there is no past/future constraint. Amending to null clears the due date (task becomes undated)." Define the date format/timezone (see M1).

### H4 — Timezone / "today vs past" boundary is named as a requirement but left undefined
- **Location:** UX "Overdue" (line 68: "no false-overdue at end of day"), addendum overdue computation (line 28), test tooling (line 45: "pin a fixed clock").
- **Problem:** The PRD correctly flags the end-of-day boundary as a hazard but never specifies the reference: Is "overdue" computed in the user's local timezone or the server's? Is dueDate a date-only value or a timestamp? "End of day" in whose timezone? Client computes overdue from raw `dueDate` (line 28) — so if dueDate is date-only, the client must decide overdue = `dueDate < today-in-local-tz`. Without nailing this, the unit test (pinned clock) and the implementation can disagree, and a user traveling across timezones gets inconsistent red dates.
- **Fix:** Specify: "dueDate is a date-only value (no time component). A task is overdue when its dueDate is strictly before the current calendar date in the **user's local timezone**. A task due *today* is NOT overdue. The pinned-clock unit test asserts the local-midnight boundary." This makes "no false-overdue at end of day" testable.

### H5 — UJ-5 / NFR4 error handling is not traceable to any FR, yet it is a required E2E journey
- **Location:** UJ-5 (line 46), NFR4 (line 77), NFR5 (line 78, "error handling" E2E), addendum line 41.
- **Problem:** Error handling is a required E2E journey and an NFR, but there is **no functional requirement** describing it — no FR says "the UI surfaces a non-blocking error on failed save and preserves the user's unsaved input." The journey ("Couldn't save — try again") implies the typed task is not lost on failure, but that retention behavior is never stated. An agent could implement an error toast that still discards the input, technically passing a weak E2E test while violating the journey's intent ("rather than silent loss").
- **Fix:** Add an FR (e.g., FR10): "On any failed task operation (network/server error), the UI displays a clear, dismissible error message and preserves the user's pending input/state so they can retry without re-entering data. No automatic retry in v1." Then the E2E test can assert both the message and input retention.

---

## Medium

### M1 — Date format / serialization is unspecified across the wire
- **Location:** addendum data model (line 11), REST body (line 20), NFR3.
- **Problem:** `dueDate?` and `createdAt` have no defined format (ISO 8601 date? datetime? epoch?). The client-computes-overdue design (line 28) depends on this. Mismatched assumptions between frontend and backend agents are a classic integration break.
- **Fix:** State serialization explicitly, e.g., "dueDate: ISO 8601 date string `YYYY-MM-DD` or null; createdAt: ISO 8601 UTC datetime."

### M2 — Password requirements & account-creation edge cases undefined
- **Location:** FR7 (line 59), A1/A4 (lines 87, 90).
- **Problem:** Email + password is chosen, but: minimum password strength? Email format validation? What happens on **duplicate email** registration? With no password reset (A4), a forgotten password = permanently locked-out account and orphaned data — acceptable for a personal tool, but the duplicate-email and email-validation behaviors must be defined to write the register test.
- **Fix:** Specify: "Registration requires a syntactically valid email (unique — duplicate returns 409) and a password of at least N characters. No other complexity rules in v1." Note the A4 lockout consequence as accepted.

### M3 — Session / logout mechanics deferred, but session lifetime affects FR9 testing
- **Location:** FR8 (line 60), addendum auth endpoints "method TBD" (line 24).
- **Problem:** Token vs. cookie session is fine to defer to architecture, but session **expiry / persistence** affects UJ-4 (same list on another device) and the isolation tests. "Logout" must invalidate access — does the E2E error/isolation suite assume sessions persist across the test? Leaving 100% of session behavior to architecture is fine; leaving *whether sessions expire at all* unstated may surprise the test author.
- **Fix:** One line: "Sessions persist until explicit logout; expiry policy TBD in architecture but must not be required for v1 core journeys." Confirms UJ-4 doesn't depend on a refresh mechanism.

### M4 — "Un-complete" round-trip is stated in FR4 but not represented in journeys or E2E
- **Location:** FR4 (line 54), UJ-3 (line 42, "check off"), NFR5 E2E list (line 78).
- **Problem:** FR4 explicitly supports un-completing, but every journey and the 5 required E2E journeys only cover completing (and the "completed stays visible with strikethrough" state). Un-complete has its own edge: when a completed-and-past-due task is un-completed, does its red overdue styling/sorting return (ties to H1)? There's no traceable scenario exercising the toggle-back path.
- **Fix:** Either add un-complete to the "complete" E2E journey as a round-trip assertion, or explicitly note it's covered by unit/component tests on the toggle. Resolve the interaction with H1.

### M5 — Concurrency / stale-update across two devices is implied by UJ-4 but unaddressed
- **Location:** UJ-4 (line 44), out-of-scope "offline sync queue with conflict resolution" (line 34).
- **Problem:** Offline conflict resolution is correctly out of scope. But UJ-4 has the same user on laptop and phone *online simultaneously*. If both edit the same task (e.g., phone completes, laptop amends date), last-write-wins is the obvious answer — but it's never stated, so an agent might over-engineer optimistic-locking/version checks, or under-handle it. This is a real online (not offline) case the out-of-scope item doesn't cover.
- **Fix:** One line: "Online concurrent edits use last-write-wins; no version/ETag conflict handling in v1." Disambiguates from the out-of-scope offline item.

### M6 — DELETE has no confirmation/undo decision
- **Location:** FR5 (line 55), UJ (none), addendum DELETE 204 (line 22).
- **Problem:** Delete is destructive and irreversible (no trash, no undo implied). UX has no requirement on whether deletion needs confirmation. For a frictionless capture tool an accidental swipe-to-delete could lose data — minor, but the UX agent will guess.
- **Fix:** State the intent: "Delete is immediate and permanent (no undo/trash in v1); [require a confirmation step / do not require confirmation]." Pick one.

---

## Low

### L1 — "Quiet red date" vs "sort to the top" is design-leaning prose that may over-constrain UX
- **Location:** UX line 68.
- **Problem:** "Quiet red date" and the red color are presentation choices embedded in the PRD; minor, but it pre-empts the UX phase. Not a blocker — just flag that color is illustrative.
- **Fix:** Mark as illustrative: "(visual treatment TBD by UX; intent is a clear, low-noise overdue signal)."

### L2 — Test framework left as "Vitest (or Jest)" — a forked choice
- **Location:** NFR5 (line 78), addendum lines 38, 45.
- **Problem:** "Vitest (or Jest)" is an unresolved either/or that two agents could resolve differently across components (project-setup vs. backend), causing config drift.
- **Fix:** Pick one (Vitest, given the modern SPA + Fastify stack) and drop the alternative.

### L3 — Out-of-scope vs. in-scope cross-check: clean, with one note
- **Location:** Scope (line 34), addendum out-of-scope (line 53).
- **Finding:** No out-of-scope item is secretly required by an in-scope FR. "Task notes" (out) is consistent with A2 (title-only). "Password reset" (out) is consistent with A4. The two out-of-scope lists (PRD line 34 vs. addendum line 53) are *nearly* identical but the PRD lists "categories, tags, search, filtering" which the addendum omits — harmless (addendum is a subset) but worth aligning so neither downstream reader thinks search is back in.
- **Fix:** Make the addendum out-of-scope list defer to the PRD's, or mirror it exactly.

### L4 — E2E journey traceability summary
- **Location:** NFR5 (line 78), UJ-1..5, FR1..9.
- **Finding:** Of the 5 required E2E journeys:
  - **create** → FR1/FR2, UJ-1: traceable. OK.
  - **complete** → FR4, UJ-3: traceable (but see M4 re: un-complete).
  - **delete** → FR5: traceable, but no dedicated UJ (minor; see M6).
  - **empty state** → UJ-2, UX line 67: traceable, but no FR backs it — it's UX-only. Acceptable since it's a state, not an operation.
  - **error handling** → UJ-5, NFR4: **NOT traceable to any FR** (see H5).
- **Fix:** Resolving H5 (add an error-handling FR) closes the only real traceability gap.

---

## Summary of required clarifications (blocking-ish for clean handoff)
1. Empty/whitespace title rules + max length (C1).
2. Cross-user access response code (404 vs 403) + unauth code (C2).
3. Completed + overdue interaction: does completion suppress red/top-sort? (H1).
4. One canonical total sort order incl. completed tasks and tie-breaks (H2).
5. Past dates explicitly allowed; clearing a due date allowed (H3).
6. Overdue timezone + date-only definition (H4).
7. Add an error-handling FR with input retention (H5).
