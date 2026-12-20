---
paths:
  - "**/*.{tsx,vue,svelte,css,scss}"
---

# Frontend web

Opt-in knowledge pack. Self-contained for project apply (no harness-only paths).

## React (if applicable)

- Functional components only
- Extract reusable logic into custom hooks
- Colocate component styles or use project CSS conventions

## Before new UI

- If the phase has `frontend.md` — follow Design source + компоновка
- Search the project for design system, kit, canonical screens; reuse kit — do **not** invent primitives if kit exists
- Deviation OK if logged in phase `frontend.md` § UX decisions and floor rules below still hold
- Without Figma/screenshots, treat chosen UI pattern as **assumption** until verified

## States and actions

- Async views: loading + error + empty (not spinner-only forever)
- Destructive actions: confirm or undo — not silent delete
- Forms: label every input; errors inline near field, not toast-only
- One primary action per screen/step; destructive separate from primary

## Layout floors

- One **primary** per screen / wizard step
- **Destructive** away from primary (edge, secondary styling, confirm)
- Form submit at bottom of form; long mobile forms may use sticky footer
- Lists: row actions at end of row; bulk actions above the table
- Hick: fewer equal-weight buttons; Fitts: primary larger / in attention zone
- Progressive disclosure for rare options; labels on buttons, not icon-only

### Hierarchy

1. Title / context (why here)
2. Main content
3. Actions (primary → secondary → destructive)

## Failure-first (forms / destructive / async)

Before shipping UI with destructive, async, or non-trivial validation — list 3–5 breakages (invalid input, timeout, concurrent edit, empty API, double-submit) and cover them in error/empty states.

## Pattern hints

| Situation | Prefer | Avoid |
|-----------|--------|-------|
| 1–3 fields, quick edit | inline / popover | full page |
| Many fields / wizard | page / steps | one long modal |
| Irreversible action | modal + explicit confirm | toast-only |
| Record context, non-blocking | drawer | full-screen modal |
| Rare filters | collapsible panel | permanent sidebar |
| Bulk list actions | toolbar above table | actions in every cell ungrouped |

## Generic defaults (no project DS)

| Pattern | Structure |
|---------|-----------|
| Form page | title → description → fields → [Cancel] [Save] |
| List + filters | title → collapsible filters → list → empty CTA |
| Settings | section → subheads → grouped fields |
| Empty | short “what belongs here” → primary CTA |
| Detail + actions | title → metadata → content → actions in header/footer |

New layout = variation of a project canonical screen when one exists.
