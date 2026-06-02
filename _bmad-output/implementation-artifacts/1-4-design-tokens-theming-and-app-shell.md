---
baseline_commit: NO_VCS
---

# Story 1.4: Design tokens, theming, and app shell

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a developer,
I want DESIGN.md tokens in Tailwind v4 and a themed app shell,
so that all UI is built on the agreed visual system from the start (UX-DR1, UX-DR2).

## Acceptance Criteria

(From epics.md → Epic 1 · Story 1.4)

1. **Given** the DESIGN.md token set, **when** the web app loads, **then** the tokens (colors light+dark, typography, spacing, radii) are available via the Tailwind v4 `@theme` and the app shell renders using them.
2. **And** the theme follows the OS preference by default and a manual toggle switches light/dark, persisting the choice.
3. **And** a placeholder list surface renders (no data/auth yet), proving the shell is wired.

**Scope guardrail:** Tailwind v4 + `@theme` tokens, light/dark theming (OS default + persisted manual toggle), and a themed **app shell** (header + a placeholder list surface). This is the visual foundation ONLY. Do NOT build the real task list / CRUD / empty-overdue-completed components (Epic 3), NO auth/login UI (Epic 2), NO TanStack Query / API wiring. The placeholder surface is static.

## Tasks / Subtasks

- [x] **Task 1 — Install + wire Tailwind v4** (AC: #1)
  - [x] web devDeps: `tailwindcss@^4`, `@tailwindcss/vite@^4`
  - [x] `web/vite.config.ts` — add the `@tailwindcss/vite` plugin (keep the react plugin + server host/port)
  - [x] `web/src/index.css` — `@import "tailwindcss";` and import it from `web/src/main.tsx`
  - [x] Verify `vite build` succeeds with Tailwind processing
- [x] **Task 2 — DESIGN.md tokens as `@theme`** (AC: #1)
  - [x] In `index.css`, declare a `@theme` block mapping DESIGN.md tokens to Tailwind namespaces: `--color-*` (background, surface, border, text, muted, accent, accent-hover, accent-contrast, success, overdue), `--font-sans` (Inter stack), spacing (4px scale is Tailwind's default — keep), `--radius-*` (sm 6px, md 8px, lg 12px). Light values are the defaults.
  - [x] Dark theme: define a manual dark variant `@custom-variant dark (&:where(.dark, .dark *));` and override the color tokens under `.dark { ... }` (or via `@theme` + `.dark` overrides) with DESIGN.md dark values.
  - [x] Inter font: load via `@fontsource/inter` (web dep) or a documented font import; reference it in `--font-sans`.
- [x] **Task 3 — Theme module (OS pref + persisted toggle)** (AC: #2)
  - [x] `web/src/lib/theme.ts` — resolve initial theme: `localStorage["theme"]` if set, else `window.matchMedia("(prefers-color-scheme: dark)")`; apply by toggling the `.dark` class on `document.documentElement`; export `getTheme()`, `setTheme("light"|"dark")`, `toggleTheme()` that persist to localStorage
  - [x] Apply the resolved theme on app start (before/early in render) to avoid a flash
  - [x] Optional small `useTheme` hook/context for the toggle button state
- [x] **Task 4 — Themed app shell** (AC: #1, #3)
  - [x] `web/src/App.tsx` — replace the bare placeholder with a shell: a header (brand "todo" + a theme-toggle button) and a centered single-column **placeholder list surface** (static "Nothing here yet."-style placeholder card — NOT the real Epic-3 empty state, just proof the shell + tokens render). Use Tailwind utilities backed by the `@theme` tokens (e.g., `bg-background text-text`).
  - [x] Layout per DESIGN.md: centered ~640px column, flat (hairline borders, no decorative shadows), comfortable spacing.
- [x] **Task 5 — Tests** (AC: #2, #3) — extend the Story 1.3 web Vitest setup
  - [x] Update `web/src/App.unit.test.tsx` for the new shell (assert brand + placeholder surface render; the toggle control is present)
  - [x] Add `web/src/lib/theme.test.ts` (or `.unit.test.ts`) — with `window.matchMedia` mocked in jsdom: initial theme follows OS pref when no stored value; `toggleTheme()` flips the `.dark` class and persists to localStorage; stored value wins over OS pref
  - [x] jsdom note: `window.matchMedia` is not implemented — stub it in the test (or in `src/test-setup.ts`)
- [x] **Task 6 — Verify** (AC: #1, #2, #3)
  - [x] `npm run lint` clean, `npm test` green (web unit incl. new theme tests), `npm --workspace @todo/web run build` succeeds
  - [x] `docker compose up --build` → web renders the themed shell; `/health` still 200 (no api regression); e2e smoke still passes (update the smoke spec's expected text if the shell copy changed)

### Review Findings (code review 2026-06-01)

- [x] [Review][Patch] `localStorage` access in `theme.ts` is unguarded — `initTheme()` runs before render, so a throw (private mode / disabled storage) blanks the whole app [web/src/lib/theme.ts] (edge, Low) — RESOLVED: `storedTheme()`/`setTheme()` wrapped in try/catch; falls back to OS pref, persistence is best-effort. Web unit tests still pass.
- [x] [Review][Dismiss] theme doesn't react to OS scheme change after load (no matchMedia change listener) — acceptable for scaffold; revisit if needed

## Dev Notes

### Architecture compliance (authoritative)
- **Styling = Tailwind CSS v4** via `@tailwindcss/vite`; DESIGN.md tokens declared in a CSS-first `@theme` block (keeps the shadcn/ui adoption path open). [Source: architecture.md#Frontend Architecture, #Core Architectural Decisions]
- **Theme:** light + dark, follows OS preference with a manual toggle, choice persisted. [Source: EXPERIENCE.md#Foundation; DESIGN.md#Colors; UX-DR2]
- **Layout/visual system** [Source: DESIGN.md]: single centered ~640px column; flat (hairline `border`, no decorative shadows); Inter single family; radii sm 6 / md 8 / lg 12 / full; 4px spacing scale (Tailwind default).

### DESIGN.md token values (map into `@theme`)
Light → Dark:
- `background` #FAFAF9 → #1C1917 · `surface` #FFFFFF → #292524 · `border` #E7E5E4 → #44403C
- `text` #1C1917 → #FAFAF9 · `muted` #78716C → #A8A29E
- `accent` #4F46E5 → #818CF8 · `accentHover` #4338CA → #A5B4FC · `accentContrast` #FFFFFF → #1C1917
- `success` #16A34A → #4ADE80 · `overdue` #DC2626 → #F87171
- Type: Inter + system fallback; radii: sm 6px / md 8px / lg 12px / full 9999px.
(Reference: `ux-designs/ux-todo-app-2026-06-01/DESIGN.md` frontmatter + Colors/Shapes; the rendered `mockups/key-screens.html` shows the intended shell.)

### Tailwind v4 specifics (verified, June 2026)
- `@tailwindcss/vite` **4.3.x** — add the plugin to `vite.config.ts`; in CSS just `@import "tailwindcss";`. No `tailwind.config.js`, no PostCSS, no autoprefixer.
- `@theme { --color-background: #FAFAF9; ... }` registers tokens and auto-generates utilities (`bg-background`, `text-text`, `border-border`, etc.) plus `var(--color-…)`.
- **Manual dark mode:** the `darkMode` config key is gone in v4 — use `@custom-variant dark (&:where(.dark, .dark *));` and toggle the `.dark` class on `<html>`. Override the color tokens inside `.dark`.

### Files being MODIFIED (read first; preserve behavior)
- `web/vite.config.ts` — currently react plugin + `server.host/port`. **Add** the tailwind plugin; **preserve** the rest (host `0.0.0.0`, WEB_PORT).
- `web/src/main.tsx` — currently renders `<App/>` in StrictMode. **Add** `import "./index.css"`; preserve render.
- `web/src/App.tsx` — currently `<main><h1>todo-app</h1><p>Coming soon.</p></main>`. **Replace** with the themed shell.
- `web/src/App.unit.test.tsx` — currently asserts "todo-app" + "Coming soon." **Update** to match the new shell so the Story 1.3 unit test stays green (don't leave it asserting removed copy).
- `e2e/specs/smoke.spec.ts` — asserts "todo-app" / "Coming soon." If the shell copy changes, **update** the smoke spec to match (keep the brand "todo"/"todo-app" assertion stable if possible to minimize churn).
- `web/package.json` — add tailwind deps (+ font dep if used).

### Previous-story learnings (1.1–1.3)
- web test stack is Vitest + jsdom + Testing Library (Story 1.3). **jsdom does not implement `window.matchMedia`** — the theme test (and any render that reads it) must stub it; add the stub to `src/test-setup.ts` or per-test.
- ESLint 9 flat config is active and CI-gated — new TS/TSX must lint clean (unused vars prefixed `_`).
- `npm test` runs web unit + api unit; keep both green. e2e smoke runs against the compose stack.
- App boots with no CSS today; this story introduces the first stylesheet — ensure `index.css` is imported once in `main.tsx`.
- No flash-of-wrong-theme: apply the `.dark` class as early as possible (e.g., in `theme.ts` executed at module load before React paints, or an inline pre-hydration step).

### Testing standards summary
- Unit (Vitest/jsdom): App shell renders; theme logic (OS-pref default, toggle flips `.dark` + persists, stored-wins). matchMedia stubbed.
- E2E: existing smoke still passes (shell visible, /health 200) — update expected copy if changed. No new e2e required for theming (visual; out of right-sized scope).
- Right-sized per NFR5 — don't snapshot-test styles; assert behavior (class toggles, persistence, presence of shell elements).

### Project Structure Notes
- New: `web/src/index.css`, `web/src/lib/theme.ts`, `web/src/lib/theme.test.ts` (or `.unit.test.ts`).
- Modified: `web/vite.config.ts`, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/App.unit.test.tsx`, `web/src/test-setup.ts` (matchMedia stub), `web/package.json`, possibly `e2e/specs/smoke.spec.ts`.
- Consistent with the architecture `web/src/{lib,components}` layout. The real `components/` + `features/` land in Epic 3 — don't pre-create them here.

### References
- [Source: epics.md#Epic 1 · Story 1.4]
- [Source: ux-designs/ux-todo-app-2026-06-01/DESIGN.md] (tokens, colors light/dark, radii, type, layout, do's/don'ts)
- [Source: ux-designs/ux-todo-app-2026-06-01/EXPERIENCE.md#Foundation] (theme: OS pref + toggle)
- [Source: architecture.md#Frontend Architecture] (Tailwind v4 @theme, shadcn-compatible)
- [Source: 1-1-…md] (Vite app, main.tsx, vite.config) · [Source: 1-3-…md] (web Vitest/jsdom, matchMedia gap, lint gate, e2e smoke)

## Dev Agent Record

### Agent Model Used

claude-opus-4-8 (1M context)

### Debug Log References

Local verification (Node 24, Docker available):
- `npm install` (tailwindcss 4, @tailwindcss/vite, @fontsource/inter added).
- `npm run lint` → clean.
- web unit tests → **4 passed** (App shell render 1; theme logic 3: OS-pref default, stored-wins, toggle flips `.dark` + persists). matchMedia stubbed in `src/test-setup.ts`.
- `npm test` (root) → web 4 + api 5 all pass.
- `npm --workspace @todo/web run build` → success (Tailwind processed, Inter bundled, CSS 8.4 kB).
- `docker compose up --build` → web serves the themed shell; `/health` 200 (no api regression); e2e smoke **2 passed** (shell renders "todo"/"Nothing here yet."; /health 200). Torn down after.

### Completion Notes List

- Wired Tailwind CSS v4 (`@tailwindcss/vite`, CSS-first); DESIGN.md tokens in a single `@theme` block with a `.dark` override set; manual dark mode via `@custom-variant dark` + `.dark` class on `<html>` (AC1).
- Theme module (`web/src/lib/theme.ts`): OS-preference default, persisted manual toggle (localStorage), applied before first paint via `initTheme()` in `main.tsx` to avoid a flash; `useTheme` hook backs the header toggle (AC2).
- App shell: header (brand "todo" + theme toggle) + a static placeholder surface ("Nothing here yet."), centered ~640px column on the tokens (AC3). Inter via `@fontsource/inter` (bundled locally — no CDN).
- Updated the Story 1.3 web unit test + e2e smoke to the new shell copy (kept brand assertion stable).
- **Bug fixed during impl:** a CSS comment containing `*/` (in `bg-*/text-*/border-*`) prematurely closed the comment and broke the Tailwind build — reworded the comment.
- Scope held: static placeholder only — no real task list/CRUD (Epic 3), no auth UI (Epic 2), no API/Query wiring. matchMedia stubbed for jsdom.

### File List

- `web/src/index.css` — NEW (Tailwind import, @custom-variant dark, @theme tokens, .dark overrides)
- `web/src/lib/theme.ts` — NEW (theme resolve/apply/toggle + useTheme)
- `web/src/lib/theme.unit.test.ts` — NEW (3 theme tests)
- `web/vite.config.ts` — MODIFIED (add @tailwindcss/vite plugin)
- `web/src/main.tsx` — MODIFIED (import index.css + @fontsource/inter; initTheme before render)
- `web/src/App.tsx` — MODIFIED (themed app shell)
- `web/src/App.unit.test.tsx` — MODIFIED (assert shell + toggle)
- `web/src/test-setup.ts` — MODIFIED (matchMedia stub for jsdom)
- `web/package.json` — MODIFIED (tailwindcss, @tailwindcss/vite, @fontsource/inter)
- `e2e/specs/smoke.spec.ts` — MODIFIED (updated expected shell copy)
- (generated, gitignored) `package-lock.json`, `node_modules/`, `web/dist/`

### Change Log

- 2026-06-01: Implemented design tokens + theming + app shell (Story 1.4). Tailwind v4 @theme tokens (light/dark), persisted OS-aware theme toggle, themed shell. All 6 tasks complete; AC1–AC3 verified (web unit 4, build OK, e2e smoke 2, /health 200). Status: review. Completes Epic 1's planned stories (1.3 + 1.4 pending code-review).
- 2026-06-01: Code review — resolved 1 patch (guard `localStorage` in `theme.ts` against private/disabled-storage throws; best-effort persistence + OS-pref fallback). Re-verified: lint clean, web unit 4 pass. Auditor clean PASS (DESIGN tokens match exactly). Status: done.
