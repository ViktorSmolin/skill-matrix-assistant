# Code Style

Language-agnostic seed for Extra Powers overlay. Stack-specific style (TypeScript, React, Vitest, …) — install knowledge packs (`typescript-node`, `frontend-web`), not this file.

## General

- Match naming and structure of neighboring files in the same module
- Keep functions focused — split when doing multiple things
- No unexplained magic numbers or strings — name them as a constant when the meaning isn't obvious from context
- Prefer extending existing utilities over creating duplicates
- Pure helper with one real owner lives beside that owner (colocated file, matching neighbors) — promote to a shared/parent location only for an existing second consumer or an existing shared home for that concern, never to pre-empt reuse or dodge a leaf import
- Before wrapping or working around a shared/kit control, check whether a neighbor already uses that control for the same concern and match its prop/API shape — prefer the control's existing props over a DOM/CSS workaround, and after a failed approach revert to the neighbor's pattern instead of inventing a second workaround
- New pattern or approach only with justification: reuse an existing one unless it is a proven anti-pattern; ask outside an active spec phase, record as a risk-decision inside one (`spec-workflow.mdc`)
- Do not introduce new major dependencies without asking
- Never swallow an error silently — no empty catch/except; log or rethrow
- Follow existing error-handling patterns in the repo; no new error libraries without asking

## Tests

- When the project already has a test layout and commands (AGENTS.md / package scripts), add or update tests for behavior changes there
- Do not invent a parallel test stack in Extra Powers overlay
