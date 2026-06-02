---
title: "todo-app PRD"
status: final
created: 2026-06-01
updated: 2026-06-02
---

# todo-app — Product Requirements Document

## 1. Overview

A single-user personal todo app for the web. Users capture tasks, give them a due date, track which are overdue, and clear them as they get done — so nothing slips and their head stays empty. It is deliberately **not** a collaboration tool: there are no shared lists, no assignment, no team features. Each user has their own private list, reachable from any device behind a login.

**Job-to-be-done:** _"When I think of something I need to do by a certain day, I want to capture it, track its deadline, and clear it once it's done — so nothing slips."_

## 2. Goals & Success Metrics

| Goal | Success signal | Counter-metric (guardrail) |
|------|----------------|----------------------------|
| Nothing slips | User returns regularly; overdue items get resolved, not abandoned | Don't let the list become a graveyard of ignored overdue tasks |
| Capture is frictionless | A task can be created in seconds | Don't add capture steps (mandatory fields, categories) that slow it down |
| Data is never lost | Tasks persist across sessions and devices | Don't trade durability for a feature |

_Metrics are qualitative by design — this is a personal tool, not a growth product._

## 3. Users & Context

A single individual managing their own tasks. No roles, no multi-stakeholder dynamics. The same person creates, edits, completes, and deletes everything they see. Identity exists only so a user's list follows them across their own devices — not for sharing.

## 4. Scope

**In scope (v1):** task create / set due date / amend due date / complete / delete; per-user accounts with login; private per-user lists accessible across devices; durable server-side storage.

**Out of scope (v1):** collaboration / sharing / assignment; recurring tasks; task notes or descriptions (title only); offline sync queue with conflict resolution; password reset & email verification; account deletion / data export; reminders/notifications; categories, tags, search, filtering.

## 5. User Journeys

**UJ-1 — Capture (the core moment).** Sam opens the app, taps add, types "Call the dentist," optionally sets a due date, and it's saved. Seconds, minimal friction.

**UJ-2 — First run.** A brand-new user opens an empty list. They see a friendly empty state with one obvious "add your first task" affordance — the empty state is the onboarding.

**UJ-3 — Staying on top of deadlines.** Sam opens the list and immediately sees what's overdue (red due date) and what's coming, ordered by due date. They amend a date that slipped, and check off two things they finished.

**UJ-4 — Sign in from another device.** Sam logs in on their phone and sees the exact same list they left on their laptop.

**UJ-5 — Something went wrong.** A save fails (network/server). Sam sees a clear error message ("Couldn't save — try again") rather than silent loss or a frozen screen.

## 6. Functional Requirements

### 6.1 Task Management
- **FR1** — A user can create a task with a title. The title is required and must contain non-whitespace text; an empty or whitespace-only title is rejected. Titles are capped at 280 characters.
- **FR2** — A user can set a due date on a task. A due date is optional at creation and may be any calendar date, including one in the past (a past due date is immediately overdue).
- **FR3** — A user can amend a task's title and its due date, and can clear (remove) the due date to return the task to undated. Amended titles are subject to the same validation as FR1.
- **FR4** — A user can mark a task complete and un-complete it. "Complete" is a status flag and carries no separate date.
- **FR5** — A user can delete a task. Deletion requires an explicit confirmation step to guard against accidental loss; it is permanent.
- **FR6** — A user can view their tasks as a single list with a deterministic order (see §7 Ordering).
- **FR7** — When any task operation fails, the user is shown a clear error message and the input they were editing is preserved (never silently discarded). See NFR4.

### 6.2 Identity & Access
- **FR8** — A user can create an account with an email and password. An email already registered is rejected.
- **FR9** — A user can log in and log out. A logged-in session persists across browser restarts until the user explicitly logs out.
- **FR10** — A user sees and can act on **only their own** tasks. Requests without a valid session are rejected (HTTP 401); a request for a task that belongs to another user (or does not exist) returns HTTP 404, revealing nothing about its existence.

## 7. UX Requirements (key states)

The product is mostly interaction, so the states the operations imply are first-class requirements:

- **Empty / first-run** — friendly prompt with a clear add affordance; no clutter.
- **Overdue** — an *incomplete* task whose due date is before today shows a quiet **red date**. "Overdue" is evaluated in the user's local timezone on whole-calendar-day boundaries: a task due *today* is not overdue; it becomes overdue at the start of the following day. Completed tasks are never shown as overdue, regardless of date.
- **Completed** — completed tasks **stay visible** with a strikethrough; they are not hidden or removed automatically.
- **Ordering** — one deterministic sort: incomplete tasks first, then completed tasks. Within each group, tasks are ordered by due date ascending, with undated tasks last; ties are broken by creation time (oldest first). Because overdue tasks have the earliest due dates, they naturally surface at the top of the incomplete group.

## 8. Non-Functional Requirements

- **NFR1 — Durability.** Tasks are stored server-side and survive sessions and device changes. Losing a user's list is the failure mode that kills trust.
- **NFR2 — Data isolation & credential security.** Per-user data is strictly isolated; access requires authentication and every task operation is scoped to the authenticated user (enforcement per FR10). Passwords are stored only as a salted hash — never in plaintext or reversible form — with a minimum length of 8 characters. Traffic is served over HTTPS.
- **NFR3 — Input validation.** The server validates every input (non-empty trimmed title within the length cap, well-formed date) and does not trust the client as gatekeeper; invalid input is rejected with HTTP 400.
- **NFR4 — Error transparency.** When an operation fails (network, server, or validation), the user gets a clear, simple error message and the input they were editing is preserved — no silent data loss. (No automatic retry/offline queue in v1.)
- **NFR5 — Quality / QA-throughout.** Quality is built in, not appended. Acceptance criteria are defined with each story (ATDD); tests are written alongside each component as it is built. Coverage is right-sized to risk: real coverage on persistence, the overdue date boundary, API behavior, and per-user isolation; light coverage on basic CRUD happy paths. End-to-end tests cover every defined user journey (create, complete, delete, empty state, error handling). No load/performance testing — single-user at dozens-of-tasks scale makes it unwarranted.
- **NFR6 — Simplicity.** Scale and performance are explicit non-goals; the simplest design that satisfies the above wins.

## 9. Resolved Decisions

All open assumptions were confirmed by the product owner on 2026-06-01:

| Ref | Decision |
|-----|----------|
| A1 | Authentication is **email + password** (not OAuth). |
| A2 | Tasks have a **title only** — no notes/description field in v1. |
| A3 | Success is measured **qualitatively**; no analytics instrumentation in v1. |
| A4 | **No** password reset or email verification in v1. |

No open questions remain that block downstream UX, architecture, or epics/stories work.

## 10. v1 Scope Reduction (2026-06-02)

To slim the build to two stories per remaining epic, the following were deferred/trimmed from the v1 MVP (epics + sprint plan updated accordingly). The original requirements remain valid for a later release.

| Requirement | v1 decision |
|-------------|-------------|
| **FR3** — amend a task's title / due date (in-place editing) | **Deferred post-MVP.** v1 has no edit; a wrong task is deleted and re-created. |
| **FR5** — delete *confirmation dialog* | **Dropped.** Delete (FR5) remains but is immediate — no confirm modal in v1. |
| **FR7 / NFR4** — resilient failure handling (input retention, optimistic update + rollback) | **Downgraded** to a simple, clear error message on failure (no silent loss). Optimistic UI deferred. |
| **FR9** — explicit logout | **Deferred post-MVP.** Sessions persist until the JWT cookie expires (maxAge); register + login + isolation retained. |

Unchanged core: create + due date (FR1/FR2), complete/un-complete (FR4), delete (FR5), deterministic list + overdue/empty/completed states (FR6), per-user accounts + isolation (FR8/FR10). Rationale: keep the deadline-tracking value and security; cut editing, modal confirmation, and optimistic-update complexity.

---

_Implementation depth — stack (Fastify + SQLite), REST contract, data model, test tooling (Vitest/Playwright + Postman/Chrome DevTools/Playwright MCP), AI-agent delivery, and the component breakdown — lives in `addendum.md` and feeds the architecture and epics/stories phases._
