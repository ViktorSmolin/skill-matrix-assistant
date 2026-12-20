# 10. Advanced

**Цель:** расширить agent harness за пределы IDE — SDK, automations, CI.

**Предыдущий:** [09-02-bootstrap-existing-project.md](09-02-bootstrap-existing-project.md) · **Следующий:** [99-resources.md](99-resources.md)

---

## Cursor SDK

Run Cursor agents programmatically from scripts, CI, or backend services.

| Package | Language |
|---------|----------|
| `@cursor/sdk` | TypeScript (npm) |
| `cursor-sdk` | Python (pip) |

Docs:
- [cursor.com/docs/sdk/typescript](https://cursor.com/docs/sdk/typescript)
- [cursor.com/docs/sdk/python](https://cursor.com/docs/sdk/python)

### Use cases

| Pattern | When |
|---------|------|
| `Agent.prompt()` | One-shot: CI step, script, GitHub Action |
| `Agent.create()` + `agent.send()` | Streaming, multi-turn, cancellation |
| Cloud runtime | Agent runs on Cursor VM against cloned repo |
| Local runtime | Agent runs on caller machine against `cwd` |

### Example (TypeScript one-shot)

```typescript
import { Agent } from "@cursor/sdk";

const result = await Agent.prompt("Run lint and fix issues in src/", {
  apiKey: process.env.CURSOR_API_KEY!,
  model: { id: "composer-2.5" },
  local: { cwd: process.cwd() },
});
```

Requires `CURSOR_API_KEY` environment variable.

---

## Cursor Automations

Automate recurring agent workflows outside manual chat.

- Trigger on schedule, webhook, or event
- Glass UI: Automations in Cursor
- Combine with MCP for external integrations

See Cursor docs for Automations setup.

---

## Marketplace plugins

Marketplace-плагины — опциональный способ расширить агента; harness сам не требует ни одного из них (required stack — [05-03-required-stack.md](05-03-required-stack.md)). User workflow: [README.md](../README.md).

Marketplace includes:
- Required stack ([05-03-required-stack.md](05-03-required-stack.md))
- MCP server bundles (Context7 — см. [05-02-mcp-catalog.md](05-02-mcp-catalog.md))
- Agent configurations

Update: Plugins UI.

---

## CI integration patterns

| Pattern | Implementation |
|---------|----------------|
| PR review bot | SDK `Agent.prompt()` on PR webhook |
| Lint fix | SDK local runtime on CI runner |
| Spec validation (sections exist) | **Не делаем** (2026-08). Soft gates: plan Step 6 + execute Step 1. Non-goal + триггер возврата: [specs/README.md § Non-goals](../specs/README.md#non-goals-осознанно) |
| Agent config sync | `AGENTS.md` + `.cursor/` in repo |

**Portable layer in CI:** AGENTS.md commands (`npm test`, `npm lint`) work regardless of IDE.

**Не путать с harness static audit:**
`node "$EP_HOME/scripts/audit/run.mjs" --root <project>`
— не CI-gate meta-репо по умолчанию (links/dangling/ingest/overlay).
Повторяемый read-only app-drift check — `/expo-scan` (итог для человека);
устаревший overlay обновляет `/expo-init`. В ядре audit запускают после правок корпуса. Решение и
non-goals: `$EP_HOME/scripts/audit/README.md`. Слои post-execute:
[08-02 § Слои качества](08-02-feature-packages.md#слои-качества-проверки).

---

## Harness engineering (cross-tool)

Invest in layers that survive tool switches:

| Portable | Tool-specific |
|----------|---------------|
| AGENTS.md | `.cursor/rules/` |
| MCP servers | Cursor hooks |
| Spec packages | `.extra-powers/specs/` + harness `/expd-*` |
| CI sensors (test, lint, build) | Background agents |
| Pre-commit hooks | Marketplace plugins |

Reference: [agent-engineering-handbook](https://github.com/d-padmanabhan/agent-engineering-handbook) — rules, skills, MCP, hooks for 15+ stacks.

---

## Background agents

For tasks > 30 minutes:
- Documentation generation
- Large refactors
- Test suite repair

Run in cloud sandbox — monitor from Cursor UI. Requires appropriate Cursor plan.

---

## Best-of-N pattern

Launch parallel isolated attempts (git worktrees) for hard problems. Built-in via `best-of-n-runner` subagent type.

---

## Чеклист advanced setup

- [ ] SDK evaluated for CI/automation needs
- [ ] CURSOR_API_KEY secured (never in repo)
- [ ] Portable layer (AGENTS.md, CI) independent of Cursor
- [ ] Marketplace plugins documented for team

---

**Назад:** [09-02 · Bootstrap existing](09-02-bootstrap-existing-project.md) · **Далее:** [99 · Resources](99-resources.md) · [Оглавление](README.md)

*Актуализация: август 2026*
