# 02-03. Rules vs Skills vs Hooks

**Цель:** выбрать правильный инструмент для каждого типа инструкций.

**Предыдущий:** [02-02 · AGENTS.md](02-02-agents-md.md) · **Следующий:** [02-04 · Rules Authoring](02-04-rules-authoring.md)

---

## Decision tree

```mermaid
flowchart TD
    start[Нужна инструкция] --> q1{Агент должен помнить всегда?}
    q1 -->|Да| q2{Применяется к конкретным файлам?}
    q1 -->|Нет| q3{Многошаговый workflow?}
    q2 -->|Да| rule_glob[Rule с globs]
    q2 -->|Нет| rule_always[Rule alwaysApply]
    q3 -->|Да| skill[Skill SKILL.md]
    q3 -->|Нет| q4{Должно выполняться детерминированно?}
    q4 -->|Да| hook[Hook hooks.json]
    q4 -->|Нет| q5{Инструкция иногда relevant по теме?}
    q5 -->|Да| rule_intel[Rule Apply Intelligently]
    q5 -->|Нет| agents_md[AGENTS.md]
```

---

## Rule: Apply Intelligently (Intelligent apply)

Четвёртый режим activation rules — **между** alwaysApply и skills. Подробный формат: [02-01 · Rules](02-01-rules.md).

| | Always Apply | Apply Intelligently | globs | Manual |
|--|--------------|---------------------|-------|--------|
| **Frontmatter** | `alwaysApply: true` | `description` + `alwaysApply: false`, без `globs` | `globs: ...` | без description/globs |
| **Когда в контексте** | Каждая сессия | Агент **сам решает** по `description` | Файлы по паттерну в чате | `@rule-name` |
| **Кто выбирает** | Cursor always | Model по relevance | Cursor по файлам | Вы |

### Пример

```markdown
---
description: PostgreSQL migration conventions and schema safety. Use when writing migrations, SQL, or database schema changes.
alwaysApply: false
---

# Database Rules

- Ask before destructive migrations
- Match naming in existing migrations under `db/migrations/`
- See `db/migrations/001_initial.sql` as canonical example
```

**Критично:** `description` пишите **от третьего лица**, с trigger-словами (migration, SQL, schema, PR review…) — агент читает его чтобы решить, подключать ли rule.

### Intelligent rule vs Skill

Оба загружаются **не всегда**, но механизм разный:

| | Apply Intelligently (rule) | Skill |
|--|---------------------------|-------|
| **Формат** | `.mdc` в `.cursor/rules/` | `SKILL.md` в `.cursor/skills/` |
| **Содержание** | Короткие constraints, standards | Multi-step workflow, scripts |
| **Discovery** | По `description` rule | По `description` skill |
| **Invoke** | Авто + `@rule-name` | Авто + `/ep-…` (harness process) |
| **Рекомендация Cursor** | Legacy для простых подсказок | **Предпочтительно** для workflows |

**Intelligent rule** — если это **короткий standard** («при работе с migrations делай X»).

**Skill** — если это **процесс** (checklist, шаги, verify loop, slash-команда).

Cursor рекомендует мигрировать intelligent rules и slash commands в skills: `/migrate-to-skills`.

### Intelligent rule vs AGENTS.md

| Intelligent rule | AGENTS.md |
|------------------|-----------|
| Тематический standard (DB, auth, API) | Baseline для всего repo |
| Cursor-only | Portable |
| Подключается когда relevant | Session start |

Operational baseline (`npm test`, Always/Ask/Never) → **AGENTS.md**, не intelligent rule.

---

## Сравнительная таблица

| | Rules | Skills | Hooks | AGENTS.md |
|--|-------|--------|-------|-----------|
| **Загрузка** | Static (always/globs/intelligent) | Dynamic (по relevance) | Event-driven | Session start |
| **Контекст** | Всегда в окне (если active) | По demand | Не в prompt | Session start |
| **Скрипты** | Нет | Да (optional) | Да (required) | Нет |
| **Override** | Агент может игнорировать | Агент может не вызвать | **Нельзя** | Агент может игнорировать |
| **Slash-команда** | `@rule` | `/ep-…` (user process) | — | — |
| **Лучше для** | Standards, style, security | Workflows, playbooks | Lint gates, security blocks | Build/test/conventions |

---

## Примеры по типу задачи

| Задача | Инструмент |
|--------|------------|
| «Всегда используй ES modules» | Rule (alwaysApply) |
| «CSS только через variables» | Rule (globs: `**/*.css`) |
| «При migrations — naming из db/migrations/» | Rule (Apply Intelligently) |
| «Release checklist из 10 шагов» | Skill |
| «PR review workflow» | Skill (`disable-model-invocation: true`) |
| «Блокировать curl без approve» | Hook (`beforeShellExecution`) |
| «npm run test после каждого edit» | Hook (`afterFileEdit`) или Skill expa-verify |
| «npm run build && npm test» | AGENTS.md |

---

## Миграция slash commands → Skills

Legacy `.cursor/commands/*.md` → Skills:

```text
/migrate-to-skills
```

В Agent chat. Конвертирует:
- «Applied intelligently» rules (description, без globs/alwaysApply)
- Все slash commands

Подробнее: [03-01-skills.md](03-01-skills.md)

**Authoring rules/skills:** machine skill `expd-author` (`$EP_HOME/skills/expd-author/SKILL.md`) — `/expd-author` для CREATE / EDIT / REVIEW; см. [02-04-rules-authoring.md](02-04-rules-authoring.md).

---

## Антипatterns

| ❌ Не делайте | ✅ Вместо этого |
|--------------|----------------|
| 10 alwaysApply rules по 500 строк | 2–3 коротких alwaysApply + scoped rules |
| Release workflow в rule | Skill с checklist |
| Security block в rule | Hook с failClosed |
| Дублировать AGENTS.md в rules | AGENTS.md + cursor-specific rules |
| Intelligent rule для каждого edge case | Skill или mention в prompt |
| Intelligent rule вместо skill с 5+ шагами | Skill (`/migrate-to-skills`) |

---

## Чеклист

- [ ] Always Apply rules < 2000 токенов
- [ ] Intelligent rules — короткие, description с trigger terms
- [ ] Workflows в skills, не в intelligent rules
- [ ] Критичная безопасность в hooks
- [ ] AGENTS.md для build/test/conventions
- [ ] Legacy commands мигрированы через `/migrate-to-skills`

---

**Назад:** [02-02 · AGENTS.md](02-02-agents-md.md) · **Далее:** [02-04 · Rules Authoring](02-04-rules-authoring.md) · [02-05 · Doc principles](02-05-documentation-principles.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
