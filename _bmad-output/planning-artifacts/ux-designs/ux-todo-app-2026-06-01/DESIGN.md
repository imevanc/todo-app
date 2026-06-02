---
title: "todo-app — Design"
status: final
created: 2026-06-01
updated: 2026-06-01
sources:
  - ../../prds/prd-todo-app-2026-06-01/prd.md
colors:
  light:
    background: "#FAFAF9"   # warm off-white app canvas
    surface: "#FFFFFF"      # cards, rows, inputs
    border: "#E7E5E4"       # hairline dividers, input borders
    text: "#1C1917"         # primary text
    muted: "#78716C"        # secondary text, placeholder, completed labels
    accent: "#4F46E5"       # primary action (indigo)
    accentHover: "#4338CA"
    accentContrast: "#FFFFFF"
    success: "#16A34A"      # completion check
    overdue: "#DC2626"      # overdue due-date text
  dark:
    background: "#1C1917"
    surface: "#292524"
    border: "#44403C"
    text: "#FAFAF9"
    muted: "#A8A29E"
    accent: "#818CF8"
    accentHover: "#A5B4FC"
    accentContrast: "#1C1917"
    success: "#4ADE80"
    overdue: "#F87171"
typography:
  fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
  scale:
    display: "1.5rem"    # 24px — empty-state heading, page title
    body: "1rem"         # 16px — task titles, inputs
    small: "0.875rem"    # 14px — due-date chips, secondary
    caption: "0.75rem"   # 12px — helper/error microcopy
  weight:
    regular: 400
    medium: 500
    semibold: 600
  lineHeight: 1.5
rounded:
  sm: "6px"     # chips, inputs
  md: "8px"     # buttons, rows
  lg: "12px"    # dialog, cards
  full: "9999px" # checkbox, avatar
spacing:
  base: "4px"   # scale = base * {1,2,3,4,6,8} → 4,8,12,16,24,32
components:
  - checkbox
  - taskRow
  - taskInput
  - dateChip
  - button
  - confirmDialog
  - emptyState
  - errorToast
  - authForm
---

# todo-app — Design

## Brand & Style

`[ASSUMPTION]` Calm, minimal, focused. The interface is a quiet sheet of paper; the user's tasks are the only thing with weight. No decoration that doesn't carry meaning — color is used almost exclusively to communicate *state* (overdue, complete, actionable), not to entertain. The emotional target is **relief**: open the app, see exactly what matters, clear it, close it. Warm neutrals (stone, not cold gray) keep it human rather than clinical.

## Colors

Semantic, token-driven (see frontmatter `colors.light` / `colors.dark`). `[ASSUMPTION]` Both light and dark themes ship; theme follows the OS preference by default with a manual toggle.

| Role | Light | Dark | Used for |
|------|-------|------|----------|
| `background` | `#FAFAF9` | `#1C1917` | App canvas |
| `surface` | `#FFFFFF` | `#292524` | Rows, inputs, dialogs |
| `border` | `#E7E5E4` | `#44403C` | Hairlines, input borders |
| `text` | `#1C1917` | `#FAFAF9` | Primary text |
| `muted` | `#78716C` | `#A8A29E` | Secondary text, placeholders, **completed task labels** |
| `accent` | `#4F46E5` | `#818CF8` | Primary buttons, focus ring, checked box |
| `success` | `#16A34A` | `#4ADE80` | The completion check mark |
| `overdue` | `#DC2626` | `#F87171` | Overdue due-date text only (per PRD §7) |

Color discipline: `overdue` red appears **only** on the due date of an incomplete, past-due task — never as a background, never on completed tasks. `accent` carries actionability. Everything else is neutral.

## Typography

`[ASSUMPTION]` Single family — **Inter** with a system fallback stack. One family keeps it calm; weight and size carry hierarchy.

- **Display** `1.5rem` / semibold — empty-state heading, page title
- **Body** `1rem` / regular — task titles, input text (medium weight for emphasis where a title is the focal element)
- **Small** `0.875rem` / regular — date chips, secondary labels
- **Caption** `0.75rem` / regular — helper text and error microcopy

Line-height `1.5` throughout. No italics except the empty-state encouragement line (optional).

## Layout & Spacing

4px base unit; the usable scale is **4 / 8 / 12 / 16 / 24 / 32**. `[ASSUMPTION]` Single centered column, max-width ~640px, generous vertical rhythm — a task list reads top-to-bottom, so horizontal chrome is minimized. Comfortable row height (≥44px touch target) over dense packing; this is dozens of tasks, not thousands.

## Elevation & Depth

Mostly flat. `[ASSUMPTION]` Surfaces sit on the canvas with a hairline `border`, not a shadow. The only real elevation is the **confirm dialog** and the **error toast**, which lift with a soft shadow + a scrim behind the dialog. Flatness reinforces calm.

## Shapes

Soft, not pill-y. `rounded.md` (8px) for rows and buttons, `rounded.sm` (6px) for chips/inputs, `rounded.lg` (12px) for the dialog. The checkbox is `rounded.full` (circle) `[ASSUMPTION]` — a circle reads as "tap me," and the fill-on-complete moment is more satisfying round.

## Components

> Visual reference: [`mockups/key-screens.html`](./mockups/key-screens.html) — List (light/dark), empty, delete-confirm, error toast, login, all rendered from these tokens. Spines win on conflict with the mock.

Visual specs (behavior lives in EXPERIENCE.md → Component Patterns):

- **checkbox** — circular, `border` outline when empty; on check, fills `accent` with a white `success`-toned check glyph and a brief scale spring `[ASSUMPTION]`.
- **taskRow** — `surface`, `rounded.md`, hairline border, 16px padding; checkbox left, title center (truncates with ellipsis), date chip + actions right. Completed: title → `muted` + strikethrough.
- **taskInput** — single line, `surface`, `rounded.sm`; placeholder "Add a task…" in `muted`. Inline date affordance.
- **dateChip** — `small` text, `rounded.sm`, subtle bg; neutral normally, `overdue` red text when past-due + incomplete. Tappable to open the date picker.
- **button** — primary: `accent` bg / `accentContrast` text; secondary: transparent with `border`; destructive (in dialog): `overdue` red.
- **confirmDialog** — centered card, `rounded.lg`, scrim behind; title + body + cancel/confirm. Used for delete.
- **emptyState** — centered, `display` heading + one `muted` line + a prominent "Add your first task" affordance.
- **errorToast** — bottom, `surface` + shadow, `caption`/`small` text, brief auto-dismiss with a manual close; never blocks input.
- **authForm** — centered single column, email + password fields, primary button; minimal.

## Do's and Don'ts

- **Do** let neutrals dominate; reserve color for state.
- **Do** keep one accent. Resist a second brand color.
- **Don't** use red for anything but overdue. Don't put red on completed tasks.
- **Don't** add celebratory confetti on completion `[ASSUMPTION]` — the satisfying beat is the quiet fill + strikethrough, not a party. (Easy to revisit if you want more delight.)
- **Don't** introduce shadows as decoration; elevation means "this floats above the page" (dialog, toast) and nothing else.
