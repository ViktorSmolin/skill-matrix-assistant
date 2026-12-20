# 04. Subagents и оркестрация

**Цель:** делегировать подзадачи с изолированным контекстом.

**Предыдущий:** [03-01-skills.md](03-01-skills.md) · **Следующий:** [04-02-custom-agents-roles.md](04-02-custom-agents-roles.md)

**Портативность:** Cursor-only

---

## Зачем subagents

| Проблема | Решение |
|----------|---------|
| Exploration засоряет основной чат | Subagent с fresh context |
| Нужна специализация (review, debug) | Custom agent с focused prompt |
| Параллельные независимые задачи | Multitask / multiple subagents |
| Долгие задачи блокируют редактор | Background agents |

---

## Custom subagents (.cursor/agents/)

### Формат

```markdown
---
name: security-reviewer
description: Review changes for auth, secrets, and OWASP risks in this repo. Use when reviewing security-sensitive PRs or before merge of auth changes.
---

You are a security reviewer for this repository...
```

### Locations

| Path | Scope | Priority |
|------|-------|----------|
| `.cursor/agents/` | Project (в git) | Higher |
| `~/.cursor/agents/` | All projects | Lower |

### Description

Включайте **«use proactively»** для автоматической delegation:

```yaml
description: Security reviewer for auth and secrets. Use proactively when reviewing security-sensitive changes.
```

---

## Built-in subagent types (Task tool)

Агент может запускать встроенные subagents через Task tool. Список Cursor может расширяться; harness чаще использует:

| Type | Назначение |
|------|------------|
| `explore` | Быстрый read-only поиск по codebase |
| `generalPurpose` | Multi-step research и tasks |
| `shell` | Command execution specialist |
| `ci-investigator` | Анализ failed CI checks |
| `best-of-n-runner` | Isolated git worktree experiments |
| `security-review` | Security review локальных изменений |
| `cursor-guide` | Вопросы по продукту Cursor |
| `docs-researcher` | Fetch docs внешних библиотек |

**Когда использовать explore:** «найди все usages X» — не засоряйте основной чат.

---

## Background agents

Запускайте длительные задачи в фоне:
- Генерация документации
- Large refactors
- Test suite fixes

Работают в cloud sandbox — не блокируют локальный редактор. Требуют подходящий тариф Cursor.

---

## Multitask

Cursor может разбить задачу на параллельные sub-agents (до 8 одновременно). Эффективно когда подзадачи **независимы**:

- Fix lint errors в разных packages
- Generate docs для unrelated modules
- Parallel test investigation

**Не используйте** для tightly coupled changes (shared interfaces).

---

## Оркестрация в методологиях

| Framework | Оркестрация |
|-----------|-------------|
| **Harness** | `/expd-spec-init`, `/expd-plan`, `/expd-execute`, spec packages |
| **Custom** | Task tool + `.cursor/agents/` |

Подробнее: [08-02-feature-packages.md](08-02-feature-packages.md) · [05-03-required-stack.md](05-03-required-stack.md)

**Роли planner / reviewer / debugger и когда писать custom agents:** [04-02-custom-agents-roles.md](04-02-custom-agents-roles.md)

---

## Project agents (template)

Harness template **не включает** default agents в `.cursor/agents/` — spec и planning через `/expd-spec-init` и `/expd-plan`.

Добавляйте custom agents только для project-specific expertise. Не дублируйте harness skills:

| Skill | Не заменять agent'ом |
|-------|----------------------|
| `/expd-spec-init` | initiative, roadmap |
| `/expd-plan` | phase spec authoring |
| `expa-review` | code review |
| `/expo-debug` | debugging |

Orchestration: **phase skill chain** + spec packages — см. [08-02-feature-packages.md](08-02-feature-packages.md)

Task delegation triggers (large phases): `$EP_HOME/skills/expd-execute/references/subagent-delegation.md` — harness orchestrates; gates and artifacts stay on main agent.

## Loop vs graph (архитектурный выбор)

Harness — **loop, не graph**: один main agent владеет фазой, артефактами, gates (см. rationale в `$EP_HOME/skills/expd-execute/references/subagent-delegation.md`). Task-субагенты — точечный выход в «граф» (изоляция контекста, параллельность, tool specialization), не «зоопарк ролей».

**Не переоткрывать «graph engineering» как новую парадигму:** loop — осознанный дефолт для нашего масштаба (одна фаза, одна сессия). Граф-топология (state schemas, fan-out/fan-in, durable execution) оправдана при сотнях узлов и многочасовых прогонах через сбои — у нас этого нет. Триггер вернуться: одна фаза перестаёт реализовываться одним main agent за разумное время.

## Best practices

1. **One job per agent** — focused subagents работают лучше
2. **Detailed descriptions** — trigger terms для delegation
3. **Project agents in git** — share with team
4. **New chat after subagent exploration** — если main thread перегружен

---

## Чеклист

- [ ] Custom agents для повторяющихся specialized tasks
- [ ] Task/explore для codebase search
- [ ] Background agents для long-running work
- [ ] Agents committed to git (project-level)

---

**Назад:** [03-01 · Skills](03-01-skills.md) · **Далее:** [04-02 · Custom agents](04-02-custom-agents-roles.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
