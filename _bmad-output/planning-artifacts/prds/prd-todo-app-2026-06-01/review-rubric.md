# PRD Quality Review — todo-app

**Reviewed:** 2026-06-01
**PRD:** `prd.md` (draft) · **Addendum (context):** `addendum.md`
**Posture:** Lean, single-user personal todo app, small launch. Scored proportionally — not penalized for omitting enterprise concerns (growth metrics, GTM, personas, SLAs, scale).

**Overall verdict: Ready-with-fixes.** The PRD is decision-ready in nearly all respects: scope is crisp, FRs are concrete and stably IDed, NFRs cover the things a small auth-backed app genuinely needs (durability, isolation, validation, error transparency). A handful of small ambiguities — mostly around session lifecycle and a couple of FR/UX edges — should be tightened before story-writing to avoid round-trips, but none are blocking by themselves.

---

## 1. Decision-readiness
*Can a UX designer, architect, and story-writer act without blocking questions?*

- **[Medium] Session/logout behavior is undefined — `prd.md` FR8 + NFR2.** FR8 says a user can "log in and log out" and NFR2 requires auth on every operation, but nothing states session duration, persistence ("remember me" / stay-logged-in across browser restarts), or what happens to an expired session mid-use. Since UJ-4 (cross-device) relies on re-login, the story-writer needs to know whether sessions persist or the user re-authenticates each visit. **Fix:** Add one line to FR8 or NFR2, e.g. "Sessions persist across browser restarts until explicit logout; expired/invalid sessions return the user to login without data loss." The addendum lists "logout/session" as TBD-in-architecture, which is fine for *mechanism*, but the *user-facing behavior* belongs in the PRD.

- **[Low] Account-creation success/landing state not described — `prd.md` §5 / FR7.** Journeys cover first-run empty state (UJ-2) but not the register → first-screen transition (does registering log you straight in, or bounce you to login?). **Fix:** One clause on FR7: "On successful registration the user is logged in and lands on their (empty) list."

- **[Low] No stated handling for duplicate-email registration — `prd.md` FR7.** A predictable real path for an email+password system. **Fix:** Note that registering an already-used email returns a clear error (ties naturally to NFR4).

## 2. Substance
*Are FRs concrete, testable, unambiguous, stably IDed? Any hand-waving?*

- **Strength:** FR1–FR9 are atomic, testable, and numerically IDed (FR1..FR9) with no gaps — good downstream traceability. NFR1–NFR6 likewise. Resolved Decisions (A1–A4) are explicit and dated.

- **[Medium] "amend a task's due date" (FR3) vs. addendum's "amend title" — title-edit is unspecified in the PRD.** FR3 covers amending the *due date* only. There is no FR for editing a task's *title*, yet the addendum's PATCH contract accepts `{ title, ... }` and the component table says "Amend title/date." This is a scope ambiguity: either title-editing is in scope (then it needs an FR) or it is not (then the addendum overreaches). **Fix:** Decide explicitly. If title editing is in, add "FR3b — A user can edit a task's title." If out, change the addendum PATCH body to drop `title`. Recommend in-scope (cheap, expected) — but the PRD must state it, not the addendum.

- **[Low] "in seconds" / "frictionless" (Goals, UJ-1) are not testable as written.** Acceptable for a qualitative-by-design personal tool, and the PRD explicitly says metrics are qualitative — flagged only so the story-writer treats these as design intent, not acceptance criteria.

## 3. Strategic coherence
*Do goals, scope, journeys, FRs, NFRs align? Any contradictions?*

- **Strength:** Goals → Scope → Journeys → FRs → NFRs are tightly aligned. "Nothing slips" maps to overdue handling (UJ-3, UX §7, FR6); "frictionless capture" maps to UJ-1 + FR1/FR2; "never lost" maps to NFR1/NFR4. Out-of-scope list is consistent across §4, Resolved Decisions, and the addendum.

- **[Medium] Ordering rule stated two different ways — `prd.md` FR6/§7 vs. UX §7 "overdue sorts to top."** FR6 and §7 "Ordering" both say *"ordered by due date ascending, undated at the bottom."* But §7 "Overdue" says *"overdue items sort to the top."* These can conflict: pure due-date-ascending already places the oldest overdue items first naturally, but "sort to the top" implies overdue is a separate grouping that floats above non-overdue regardless of date. A story-writer can't tell if there's one sort key (dueDate asc) or a two-tier sort (overdue group, then upcoming group). **Fix:** Pick one and state it once. Simplest consistent rule: "Sort by due date ascending; undated last. Because overdue dates are earliest, they naturally appear first — there is no separate overdue grouping." Then delete the "sort to the top" phrasing or reconcile it.

- **[Low] Addendum "complete carries no date" vs. data model has no completedAt — consistent, noted as a strength.** FR4 ("complete is a status flag, no separate date") and the addendum `Task` model (no `completedAt`) agree. Good.

## 4. Completeness for scope
*Anything a small-launch app WITH AUTH genuinely needs? Right-sized.*

- **Strength:** The auth-critical essentials are present: data isolation (NFR2, FR9, addendum auth-isolation test), durability (NFR1), server-side validation (NFR3), error transparency (NFR4), HTTPS (NFR2). This is the correct right-sized set for a personal tool.

- **[High] Password storage / credential security is not stated in the PRD.** The PRD requires email+password auth (FR7, A1) and isolation (NFR2), but never states that passwords must be stored hashed/salted, not plaintext. The addendum's data model shows `passwordHash` — but that's context, not a requirement, and the addendum is explicitly "not part of the PRD's requirements narrative." For an app whose stated #1 trust failure is data, storing credentials safely is a genuine NEED, not gold-plating. **Fix:** Add to NFR2 (or a new NFR): "Passwords are stored only as a salted hash; plaintext passwords are never stored or logged." One sentence.

- **[Medium] No requirement covering account deletion / data lifecycle.** With real user accounts and (implicitly) email addresses stored, there's no statement on whether a user can delete their account/data. For a deliberately lean v1 this may be intentionally out of scope — but it's currently *silent*, not *decided*. **Fix:** Add one line to §4 Out-of-scope ("account deletion / data export") so it's a conscious omission rather than a gap.

- **[Low] "valid date" (NFR3) undefined at the boundary.** NFR3 requires a "valid date" but doesn't say whether past due-dates are allowed at creation (you'd want to allow them — capturing something already overdue is legitimate). **Fix:** Clarify "valid date = parseable date; past dates are permitted (immediately overdue)."

- **[Low] Concurrent same-user sessions (two devices at once) unaddressed.** UJ-4 implies multi-device, and the explicit no-offline-sync decision (§4) handles the hard case, but simultaneous edits from two logged-in devices on the same account aren't mentioned. At dozens-of-tasks single-user scale this is near-zero risk; last-write-wins is the obvious default. **Fix (optional):** Note "last-write-wins; no conflict resolution" — partially implied by the out-of-scope offline-sync line, so Low.

## 5. Clarity
*Confusing, redundant, or mis-placed (impl detail leaking into requirements)?*

- **Strength:** Implementation detail is cleanly quarantined in the addendum; the PRD body stays requirement-level. The closing pointer line (§ after Resolved Decisions) correctly delegates stack/contract/tooling to the addendum. Good separation of concerns.

- **[Low] NFR5 mixes requirement with delivery method.** NFR5 ("Quality/QA-throughout") names ATDD, "tests alongside each component," and lists specific coverage targets — useful, but it drifts toward *process/delivery* (which otherwise lives in the addendum's Test-tooling/Component sections). It's defensible as an NFR because it sets a quality bar, but the per-component "as it is built" phrasing is delivery-method. **Fix (optional):** Keep the *what* (coverage on persistence, overdue boundary, isolation, journeys; no load testing) in NFR5; move the *how* (ATDD cadence, "alongside each component") to the addendum to avoid duplication with the Test-tooling section.

- **[Low] Overdue boundary appears in two places — UX §7 and (computation) addendum.** UX §7 correctly states the requirement ("no false-overdue at end of day"); the addendum states the mechanism (client computes from raw dueDate, fixed-clock tests). This is appropriate layering, not redundancy — flagged only to confirm it's intentional and consistent. No action needed.

---

## Summary of actionable findings

| # | Severity | Dimension | Location | Fix (one line) |
|---|----------|-----------|----------|----------------|
| 1 | High | Completeness | NFR2 | State passwords stored as salted hash, never plaintext/logged. |
| 2 | Medium | Substance/Coherence | FR3 vs. addendum PATCH | Decide title-editing in/out; add FR3b or drop `title` from PATCH. |
| 3 | Medium | Coherence | FR6/§7 vs. §7 Overdue | Reconcile single sort key (dueDate asc) vs. "overdue to top"; state once. |
| 4 | Medium | Decision-readiness | FR8/NFR2 | Define session persistence + expired-session behavior. |
| 5 | Medium | Completeness | §4 | Mark account deletion/data lifecycle explicitly out of scope. |
| 6 | Low | Decision-readiness | FR7 | Specify post-registration landing + duplicate-email error. |
| 7 | Low | Completeness | NFR3 | Clarify "valid date" allows past dates. |
| 8 | Low | Clarity | NFR5 | Move ATDD cadence "how" to addendum; keep coverage "what." |

No finding individually blocks downstream UX, architecture, or story work. Address #1 (security) and the three Medium coherence/readiness items (#2–#4) before story-writing to prevent round-trip questions; the Lows can be folded in opportunistically.
