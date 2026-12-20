# 02-01. Rules — конституция проекта

**Цель:** настроить `.cursor/rules/*.mdc` для постоянного контекста агента.

**Предыдущий:** [01-01 · Modes & Workflow](01-01-agent-modes-and-workflow.md) · **Следующий:** [02-02 · AGENTS.md](02-02-agents-md.md)

**Портативность:** Cursor-only (для универсального слоя используйте [AGENTS.md](02-02-agents-md.md))

---

## Формат .mdc

Rules живут в `.cursor/rules/` как markdown с YAML frontmatter:

```markdown
---
description: TypeScript conventions for this project
globs: **/*.ts
alwaysApply: false
---

# TypeScript Standards

- Use ES modules (import/export)
- Prefer destructured imports
```

### Поля frontmatter

| Поле | Тип | Назначение |
|------|-----|------------|
| `description` | string | Краткое описание (для intelligent mode) |
| `alwaysApply` | boolean | Загружать в каждой сессии |
| `globs` | string | Паттерн файлов для активации |

---

## Четыре режима активации

| Режим | Frontmatter | Когда активируется |
|-------|-------------|-------------------|
| **Always Apply** | `alwaysApply: true` | Каждая сессия |
| **Apply Intelligently** | `description`, без globs, `alwaysApply: false` | Агент решает по description |
| **Apply to Specific Files** | `globs: **/*.tsx` | Файлы в контексте чата |
| **Apply Manually** | без description/globs | `@rule-name` в чате |

### Приоритет

Team Rules > Project Rules (`.cursor/rules/`) > User Rules (Settings)

---

## Что класть в rules

**Хорошо:**
- Команды сборки: `npm run build`, `npm run test`
- Указатели на каноничные примеры: «см. `components/Button.tsx`»
- No-go zones: «не предлагать React-решения»
- Security constraints
- Краткие code style правила

**Плохо:**
- Копия entire style guide (используйте linter)
- Все возможные команды (агент знает common tools)
- Edge cases, которые редко случаются
- Дублирование AGENTS.md

**Правило:** добавляйте rule только когда агент **повторяет одну ошибку** несколько раз.

**Как формировать rules:** пошаговый процесс bootstrap + incremental — [02-04-rules-authoring.md](02-04-rules-authoring.md)

---

## Project agents

### project-context.mdc (Always Apply)

```markdown
---
description: Project stack, structure, and no-go zones
alwaysApply: true
---

# Project Context

## Stack
- Node.js 20+, TypeScript, React 19

## Structure
- `src/components/` — UI components
- `src/api/` — API clients
- `src/lib/` — shared utilities

## No-Go Zones
- Do not modify `src/legacy/` without explicit request
- Do not add new dependencies without asking
```

### security.mdc (Always Apply)

```markdown
---
description: Security and destructive operation constraints
alwaysApply: true
---

# Security

- Never commit secrets, .env, credentials
- Never run destructive git commands (force push, hard reset) unless explicitly requested
- Never delete config files without explicit approval
- Ask before database schema changes
```

### code-style.mdc (Scoped)

Нейтральный seed overlay (без стека по умолчанию). TypeScript / React / Vitest — knowledge packs `typescript-node` / `frontend-web`, не этот файл.

```markdown
---
description: Neutral project style — match neighbors; no stack defaults
alwaysApply: false
---

# Code Style

- Match naming and structure of neighboring files in the same module
- Prefer extending existing utilities over creating duplicates
- Follow existing error-handling patterns in the repo
- When the project already has a test layout, update tests there — do not invent a parallel stack
```

---

## Пакеты знаний (узкий стек)

С 1.4 плагин не подставляет сам узкие правила TypeScript / тестов / frontend UX. Их ставят в проект через `/expd-knowledge-pack` — рецепт в [COOKBOOK](../README.md#поставить-пакеты-знаний-по-стеку).

## Лимиты контекста

- **Harness MUST** (machine plugin: `communication.mdc` + `critical-rules.mdc`): ≤200 **слов** суммарно
- **Project overlay alwaysApply** (`project-context.mdc` + `security.mdc`): ≤200 **слов** суммарно — отдельный бюджет, не смешивать с harness
- Проверка: `always-on-layer-budgets.test.mjs` в install scripts
- Одна concern на rule — split большие rules; детали процесса — `spec-workflow.mdc` (intelligent), не harness MUST

---

## User Rules vs Project Rules

| | User Rules | Project Rules |
|--|-----------|---------------|
| Где | Cursor Settings → Rules | `.cursor/rules/*.mdc` |
| Scope | Все проекты | Текущий репозиторий |
| В git | Нет | Да |

User Rules — для личных предпочтений. **Harness по умолчанию:** `communication.mdc` (alwaysApply) — одно предложение для пользователя. Project Rules — для команды.

---

## Чеклист

- [ ] Создана папка `.cursor/rules/`
- [ ] `communication.mdc` + `critical-rules.mdc` (harness MUST, machine)
- [ ] `project-context.mdc` + `security.mdc` (overlay alwaysApply)
- [ ] Scoped rules для основных file types
- [ ] `always-on-layer-budgets.test.mjs` PASS (per layer ≤200 слов)
- [ ] Rules в git

---

**Назад:** [01-01 · Modes & Workflow](01-01-agent-modes-and-workflow.md) · **Далее:** [02-02 · AGENTS.md](02-02-agents-md.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
