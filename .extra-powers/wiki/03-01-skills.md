# 03. Skills — динамические workflows

**Цель:** создавать и использовать Agent Skills для многошаговых процессов.

**Предыдущий:** [02-05 · Documentation principles](02-05-documentation-principles.md) · **Следующий:** [04-01 · Subagents](04-01-subagents-and-orchestration.md)

---

## Что такое Skills

Skills — markdown-инструкции с YAML frontmatter, которые агент загружает **динамически** когда они relevant. В отличие от rules, skills не занимают контекст постоянно.

Skills могут включать:
- Multi-step workflows
- Domain knowledge
- Utility scripts
- Slash-команды (explicit invoke)

---

## Структура SKILL.md

```text
skill-name/
├── SKILL.md              # Required
├── reference.md          # Optional — детали
├── examples.md           # Optional — примеры
└── scripts/              # Optional — утилиты
    └── validate.sh
```

### Frontmatter

```markdown
---
name: expa-review
description: Review pull requests for quality, security, and maintainability. Use when reviewing PRs or code changes.
disable-model-invocation: true
---
```

| Поле | Назначение |
|------|------------|
| `name` | lowercase, hyphens, max 64 chars |
| `description` | WHAT + WHEN (third person) — critical для discovery |
| `disable-model-invocation` | `true` = только ручной `/expo-…` или `/expd-…` (user process skill) |

---

## Где хранить

| Location | Scope |
|----------|-------|
| `~/.cursor/skills/` | Все ваши проекты (personal) |
| `.cursor/skills/` | Текущий проект (team, в git) |

**Не создавайте** skills в `~/.cursor/skills-cursor/` — это internal Cursor skills.

Cursor также обнаруживает `.claude/skills/` и `.codex/skills/` для совместимости.

---

## Auto vs Manual invocation

| | Auto | Manual |
|--|------|--------|
| Frontmatter | без `disable-model-invocation` | `disable-model-invocation: true` |
| Когда | Агент решает по description | Только `/expo-…` / `/expd-…` или explicit mention |
| Пример | code-review при изменениях | commit workflow |

---

## Progressive disclosure

Держите SKILL.md **< 500 строк**. Детали — в reference files:

```markdown
## Quick Start
[Essential steps]

## Additional Resources
- Full API: `reference.md`
- Examples: `examples.md`
```

Ссылки — **один уровень** глубины от SKILL.md.

---

## Project skills

Канон с колонкой **Кто:** `$EP_HOME/skills/README.md`. Краткая сводка:

| Skill | Назначение | Кто |
|-------|------------|-----|
| `expo-init` | Project overlay first setup/update → rules + Qdrant; audit/fork | Пользователь |
| `expd-spec-init` | Initiative: context, roadmap, phase list | Оба |
| `expd-plan` | One phase: discovery + spec.md | Оба |
| `expd-execute` | Implement approved phase | Оба |
| `expo-run-tests` | Pair QA run | Оба |
| `expo-ui-polish` | Pair UI polish (`на полировке`); before run-tests; invalidates on enter | Оба |
| `expo-autopilot` | End-to-end feature: intent gate до init; resume из golden-tested snapshot; локальный дефект → bounded debug → SDD; итог разделяет agent/proxy/user, UI и seals остаются пользователю | Оба |
| `expo-debug` | Systematic debug → verify | Оба |
| `expd-qdrant` | Qdrant re-index (CLI) | Пользователь |
| `expd-knowledge-pack` | Каталог и ручная установка пакетов знаний; init/scan после «да» ставят через тот же CLI в своём прогоне. Примеры: `typescript-node`, `frontend-web`. Рецепт: [COOKBOOK](../README.md#поставить-пакеты-знаний-по-стеку). | Оба |
| `expd-author` | Create/edit/review/diagnose rules, skills, AGENTS.md | Оба |
| `expo-scan` | Drift scan → report + память в `project/scan/` + sync `.extra-powers/map/`; stale → `/expo-init`; pack checklist C → same-run CLI install после «да» | Оба |
| `expd-audit` | Аудит прогона SDD → отчёт в `project/process-audit/` | Оба |
| `expa-verify` | Verification ladder + lint/test + README coverage advisory | Агент |
| `expd-status` | Lifecycle: seals на приёмке; auto после content-approve (plan/init/execute) | Пользователь |
| `expa-review` | Diff/spec review (embedded execute) | Агент |
| `expa-write-tests` | Plan tests.md (embedded execute) | Агент |
| `expa-search` | Qdrant hybrid search | Агент |
| `expa-eval` | RAG spot-check on fresh index; recommend sync when stale | Агент |
| `expa-ui-preview` | HTML/CSS preview loop до framework-кода (plan/execute UI) | Агент |
| `expa-raw-import` | Копирует файлы/папки в `_raw/` инициативы плоским каталогом с `INDEX.md` | Агент |

**Правило:** `disable-model-invocation: true` в SKILL.md → только **Пользователь** (явный slash). Без него → агент может подхватить сам (**Агент** или **Оба**), если description триггерит по факту запроса — не проактивно без повода. **Исключения с флагом:** `expd-status` — seals «готово» ставит только человек (one-human-seal); `expo-init` и `expd-qdrant` — единственный вход к write-операциям Qdrant, флаг здесь доказывает `qdrant-ingest-policy` audit, что explicit user only может дойти до этого пути, не решение агента. **Автопилот:** под `/expo-autopilot` ведущий исполняет соседние process-skills через **Read их SKILL.md → follow**, не через Skill tool и не через slash на каждом шаге.

Пишущие SDD-skills используют exclusive writer: один writer на package и один
на worktree. Lease проверяет machine CLI
`node "$EP_HOME/scripts/project-state/work-ownership.mjs" ...`; разные
инициативы работают параллельно только в разных git worktree.

Authoring Day 0 / audit rules: `/expo-init`, `/expd-author` — см. [02-04-rules-authoring.md](02-04-rules-authoring.md).

Файлы machine skills: `$EP_HOME/skills/`.

---

## Написание description

Description — **критичен** для auto-discovery. Агент использует его чтобы решить, загружать ли skill.

```yaml
# ❌ Vague
description: Helps with documents

# ✅ Specific
description: Review code for quality, security, and maintainability following team standards. Use when reviewing pull requests, code changes, or when the user asks for a code review.
```

Правила:
- Third person
- WHAT + WHEN
- Trigger terms (PR, migration, release, PDF…)

---

## Префиксы имён (expo / expd / expa)

| Префикс | Роль |
|---------|------|
| `expo-` | Целевая работа пользователя (extra powers) |
| `expd-` | Глубокое управление процессом (extra powers deep) |
| `expa-` | В основном для агента (extra powers agent). **Не user slash** — агент запускает сам, человеку не предлагать. |

### Bare-name зеркала (Claude Code)

Claude Code plugin skill всегда достижим как `extra-powers:<name>`, но personal-скилл с тем же bare-именем выигрывает резолюцию `/name`. Установщик Claude machine-plugin (`npm run install:claude-plugin` и click-install) сам кладёт рядом тонкие зеркала `~/.claude/skills/<name>/SKILL.md` для каждого установленного `expo-*`/`expd-*` (без `expa-*`) — они просто ссылаются на настоящий `extra-powers:<name>` и не форкают его поведение (включая `disable-model-invocation`, если он есть у оригинала). Список вычисляется на install time из фактического набора скиллов, не хардкодится; устаревшие зеркала чистятся при следующем install/update. Cursor не нужен — там своего конфликта имён нет.

Сам плагинный (namespaced) скилл для этого же набора помечен на pack time `user-invocable: false` — Claude не показывает `extra-powers:<name>` в slash-picker'е и не запускает его вручную по полному имени. Иначе bare-зеркало и `extra-powers:<name>` показывались бы в picker'е одновременно с одинаковым `description` — визуальный дубль. `user-invocable` не влияет на модельную auto-инвокацию (`disable-model-invocation` — отдельное поле) и не трогает Cursor payload.

## Миграция имён expo / expd / expa

Жёсткий cutover без runtime-алиасов. Таблица — чтобы читать исходное решение по старым именам:

| Было | Стало |
|------|-------|
| `ep-init` | `expo-init` |
| `ep-project-scan` | `expo-scan` |
| `ep-spec-autopilot` | `expo-autopilot` |
| `ep-spec-run-tests` | `expo-run-tests` |
| `ep-spec-debug` | `expo-debug` |
| `ep-spec-init` | `expd-spec-init` |
| `ep-spec-plan` | `expd-plan` |
| `ep-spec-execute` | `expd-execute` |
| `ep-sync-spec-status` | `expd-status` |
| `ep-spec-process-audit` | `expd-audit` |
| `ep-author-instructions` | `expd-author` |
| `ep-qdrant-sync` | `expd-qdrant` |
| `eval-audit` | `expa-eval` |
| `qdrant-search` | `expa-search` |
| `spec-review` | `expa-review` |
| `spec-write-tests` | `expa-write-tests` |
| `verify-work` | `expa-verify` |

## Миграция legacy commands

```text
/migrate-to-skills
```

Конвертирует `.cursor/commands/*.md` и intelligent rules в Skills format. Body content копируется verbatim.

---

## Чеклист создания skill

- [ ] Name: lowercase-hyphens
- [ ] Description: specific, third person, trigger terms
- [ ] SKILL.md < 500 lines
- [ ] Scripts documented with usage
- [ ] `disable-model-invocation` если slash-only
- [ ] В git (project skills)

---

**Назад:** [02-05 · Documentation principles](02-05-documentation-principles.md) · **Далее:** [04-01 · Subagents](04-01-subagents-and-orchestration.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
