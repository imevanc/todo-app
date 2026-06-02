---
title: "todo-app — Experience"
status: final
created: 2026-06-01
updated: 2026-06-01
sources:
  - ../../prds/prd-todo-app-2026-06-01/prd.md
  - ./DESIGN.md
---

# todo-app — Experience

## Foundation

- **Form-factor:** Responsive web SPA (per PRD). One layout that scales from phone to desktop; the single centered column (`{spacing}` rhythm, ~640px max) is the same everywhere — only width and touch-target spacing flex.
- **UI system:** `[ASSUMPTION]` Hand-rolled component set against the DESIGN.md tokens (token names are shadcn-compatible, so adopting shadcn/ui later is a drop-in rather than a rewrite). Visual identity reference: `./DESIGN.md`.
- **Theme:** Light + dark, following OS preference with a manual toggle.

## Information Architecture

Flat and shallow by design — the whole app is essentially one screen plus auth.

```
/ (List)              ← the home; all task management happens here
  ├─ Add task          (inline, top of list)
  ├─ Task row          (edit title, set/amend/clear date, complete, delete)
  └─ Delete confirm    (modal over List)
/login                 ← unauthenticated entry
/register
(theme toggle, logout — in a minimal header on List)
```

**Surface closure:** every PRD need maps to a surface — task CRUD + ordering + states → **List**; identity (FR8–FR10) → **Login/Register**; error transparency (FR7/NFR4) → **error toast**, available on List. No orphan needs, no orphan surfaces.

## Voice and Tone

Plain, warm, brief. Talk like a calm friend, never a system.

| Moment | Microcopy |
|--------|-----------|
| Input placeholder | "Add a task…" |
| Empty / first run | "Nothing here yet." / "Add your first task and give it a deadline." |
| All done (list had tasks, all complete) | "All clear. Nice." `[ASSUMPTION]` |
| Save failed | "Couldn't save — try again." (from PRD UJ-5) |
| Delete confirm | "Delete this task? This can't be undone." → buttons **Cancel** / **Delete** |
| Overdue (screen-reader label) | "Overdue, was due {date}" |
| Auth error | "That email or password didn't work." `[ASSUMPTION]` (no detail leak) |

No exclamation overload, no jargon, no blame ("you" never did anything wrong).

## Component Patterns (behavioral)

- **Task input** — Enter commits the task and keeps focus in the field for rapid capture `[ASSUMPTION]`; empty/whitespace-only submit is a no-op with a quiet inline hint (per FR1). Optional date set inline before commit.
- **Checkbox** — single tap toggles complete/incomplete (FR4). Optimistic: flips instantly; on failure, reverts + error toast.
- **Date chip** — tap opens a native date picker; choosing sets/amends (FR2/FR3); a "clear" affordance removes the date (FR3). Past dates are allowed (FR2).
- **Task title** — tap (or an edit affordance) makes it editable inline; same validation as create.
- **Delete** — triggers `confirmDialog`; confirm performs the permanent delete (FR5).
- **Error toast** — non-blocking, auto-dismiss ~5s, manual close; preserves whatever the user was editing (FR7/NFR4).

## State Patterns

The states the PRD specified, made concrete:

- **Empty / first-run** — no rows; centered `emptyState` with the add affordance. The empty state *is* onboarding.
- **Loading** `[ASSUMPTION]` — initial fetch shows a minimal skeleton or a brief muted "Loading…"; avoid layout jump.
- **Populated** — ordered list (see Interaction Primitives → Ordering).
- **Overdue** — incomplete task with `dueDate` before today (user local tz, whole-day boundary): due-date chip text turns `{colors.light.overdue}`. Never on completed tasks.
- **Completed** — stays visible; title → `{colors.light.muted}` + strikethrough; sorts below incomplete. No red, ever.
- **All-complete** — list non-empty but every task done: optional gentle "All clear" affirmation above the completed rows.
- **Error** — `errorToast`; the underlying data is unchanged and the user's input is retained.

## Interaction Primitives

- **Ordering (single deterministic rule, from PRD §7):** incomplete before completed; within each group by `dueDate` ascending, undated last; ties broken by `createdAt` (oldest first). Overdue items naturally surface at the top of the incomplete group.
- **Optimistic updates** — complete/uncomplete and edits apply instantly client-side, reconcile with the server, and roll back + toast on failure. (No offline queue — PRD NFR4.)
- **Completion motion** `[ASSUMPTION]` — checkbox fill + ~150ms scale spring; title transitions to muted/strikethrough over ~200ms. Subtle, not celebratory. Respects `prefers-reduced-motion` (see Accessibility).
- **Focus retention** — after committing a task, focus stays in the input for streak-capture.

## Accessibility Floor

`[ASSUMPTION]` WCAG 2.1 AA as the floor.

- All actions keyboard-reachable: Tab to rows/controls, Enter/Space to toggle the checkbox, Enter commits the input, Esc cancels the dialog.
- Visible focus ring (`accent`) on every interactive element.
- Overdue is **not** signaled by color alone — pair the red date with a text/aria label ("Overdue, was due {date}"), so it survives color-blindness and screen readers.
- Checkbox is a real labeled control reporting checked state to assistive tech.
- Confirm dialog traps focus, is labeled, and returns focus to the triggering row on close.
- Touch targets ≥44px. Color pairs in DESIGN.md target AA contrast (verify red-on-surface and muted-on-surface at finalize).
- `prefers-reduced-motion` disables the completion spring (instant state change instead).

> Visual reference for these flows: [`mockups/key-screens.html`](./mockups/key-screens.html).

## Key Flows

**Flow 1 — Capture on the move (UJ-1).** *Sam, between meetings, remembers something.*
1. Opens the app (already logged in — session persisted, FR9).
2. Lands on the List, cursor ready in "Add a task…".
3. Types "Call the dentist", optionally taps the date chip → picks Friday.
4. Hits Enter. **Climax:** the task drops into place in due-date order, focus stays in the field — Sam could fire off three more without touching anything else. Captured in seconds; nothing slipped.

**Flow 2 — First run (UJ-2).** *A brand-new user opens an empty app.*
1. After register/login, lands on an empty List.
2. Sees "Nothing here yet. Add your first task and give it a deadline." with one obvious add affordance.
3. **Climax:** the first task they type *becomes* the list — the empty state taught them the whole app in one gesture.

**Flow 3 — The morning triage (UJ-3).** *Sam opens the list to face the day.*
1. Overdue items sit at the top, their dates glowing quiet red.
2. Sam taps a slipped task's date chip, bumps it to tomorrow — it re-sorts.
3. Checks off two finished things. **Climax:** each check fills with a satisfying tick, the title softens to gray and slides below the line — the list visibly shrinks to just what's still live.

**Flow 4 — Across devices (UJ-4).** *Sam picks up their phone.*
1. Opens the app, logs in.
2. **Climax:** the exact same list — same order, same overdue flags — is already there. The data followed them.

**Flow 5 — Something failed (UJ-5).** *A save doesn't go through.*
1. Sam edits a title; the network drops.
2. **Climax:** a quiet toast — "Couldn't save — try again" — appears; the edited text is still right there in the field, not lost. Sam retries; it saves. Trust intact.

## Responsive & Platform

- **Mobile (default mental model):** full-width column with side gutters; date picker is the OS-native control; swipe is *not* required (delete is via the row's affordance → confirm dialog) `[ASSUMPTION]` to keep one interaction model across devices.
- **Desktop:** same centered column, more breathing room; hover reveals row actions (edit/delete) that are always-visible/tappable on touch.
- No separate layouts to maintain — one responsive surface, per the lean scope.
