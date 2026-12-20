# 02-02. AGENTS.md — операционная память

**Цель:** создать портативный файл инструкций для любого coding agent.

**Предыдущий:** [02-01 · Rules](02-01-rules.md) · **Следующий:** [02-03 · Rules vs Skills](02-03-rules-vs-skills.md)

**Портативность:** универсально (Cursor, Claude Code, Codex, Copilot, Aider…)

---

## Что такое AGENTS.md

[AGENTS.md](https://agents.md) — открытый стандарт: README для AI-агентов. Дополняет human README операционными деталями:

- Точные команды build/test/lint
- Naming conventions
- Security gotchas
- Severity hierarchy для действий агента

**Не дублирует** `.cursor/rules/` — это портативный слой, который переживёт смену IDE.

**Не заменяет** `README.md` — см. ниже.

---

## README.md vs AGENTS.md

| | README.md | AGENTS.md |
|--|-----------|-----------|
| **Аудитория** | Люди (contributors, users) | AI coding agents |
| **Тон** | Описательный, onboarding | Императивный, operational |
| **Typical content** | Что делает проект, badges, screenshots | `npm test`, Always/Ask/Never, canonical paths |
| **Cursor** | Индексируется, агент может найти через search | Читается **явно** при старте сессии (стандарт) |
| **Обязателен?** | Почти всегда есть | Рекомендуется для agent work |

### Если есть только README.md (нет AGENTS.md)

Агент **может** работать — README в индексе, `@README.md` в чате, `/expo-init` читает его как источник.

**Проблемы:**
- Build/test команды часто размазаны по тексту, не в формате Always/Ask/Never
- Marketing и operational смешаны — агент путает «описание» и «инструкцию»
- README длинный → лишний noise в контексте

**Что делает `/expo-init @README.md`:**

```mermaid
flowchart LR
    readme[README.md] --> extract[Extract operational facts]
    extract --> agents[Create AGENTS.md draft]
    extract --> rules[Create minimal .cursor/rules]
    readme --> readme_stays[README stays unchanged for humans]
```

1. Читает README (+ `@README.md` если прикрепили)
2. **Извлекает** operational: stack, setup, test/lint, structure
3. **Создаёт** `AGENTS.md` — compact, agent-oriented (не копирует README целиком)
4. **Создаёт** rules — no-go zones, canonical file pointers
5. README **не трогает** (unless you ask)

**Пример invoke:**

```text
/expo-init @README.md

Extract setup/build/test into AGENTS.md.
Do not duplicate marketing sections from README.
```

### Если есть и README, и AGENTS.md

| Источник | Роль |
|----------|------|
| README | Human docs; агент — только если search/`@` |
| AGENTS.md | Primary operational memory для агента |
| `.cursor/rules/` | Cursor-specific дополнения |

При обновлении rules `/expo-init` читает **оба**, но:
- operational changes → **AGENTS.md** или rules
- README меняете сами, когда меняется human-facing описание

**Не дублируйте** одно и то же в README и AGENTS.md — DRY:

```text
README:  «We use pnpm workspaces for monorepo management.»
AGENTS.md: `pnpm install && pnpm test` + Always: run affected tests
```

### Приоритет при конфликте

1. Explicit prompt в чате  
2. Ближайший AGENTS.md (monorepo)  
3. `.cursor/rules/`  
4. README (через search — least reliable для constraints)

---

## Severity hierarchy

Структурируйте ограничения по уровням:

| Уровень | Значение | Примеры |
|---------|----------|---------|
| **Always** | Делать без спроса | Lint, affected tests, naming conventions |
| **Ask** | Спросить перед действием | Новые dependencies, schema changes, API contracts |
| **Never** | Запрещено | Commit secrets, modify .env, force push to main |

---

## Структура AGENTS.md

```markdown
# AGENTS.md

## Project Overview
[1–2 абзаца: что делает проект, основной stack]

## Setup
npm install
cp .env.example .env

## Build & Test
npm run build
npm run test
project-specific verify command

## Code Conventions
- [Naming, structure, patterns]

## Agent Behavior
### Always
- Run the verification command from this AGENTS.md after code changes
- Follow existing patterns in src/

### Ask
- Before adding dependencies
- Before database migrations

### Never
- Commit .env or secrets
- Modify auth logic without review
```

Шаблон entry file после `/expo-init`:

| IDE | Entry | Project rules |
|-----|-------|---------------|
| Cursor | `AGENTS.md` (seed в корне) | `.cursor/rules/*.mdc` |
| Claude Code | `CLAUDE.md` (seed в корне) | `.claude/rules/*.md` |

Relative markdown на оба seed в одной shared wiki ломает single-IDE overlay (install кладёт только свой entry) — поэтому имена entry здесь prose, без relative links к корню.

В mixed-репо могут лежать оба набора — это нормально.

---

## Monorepo: nested AGENTS.md

Агент читает **ближайший** AGENTS.md к редактируемому файлу:

```text
/
├── AGENTS.md              # Global: build, CI, security
├── packages/
│   ├── api/
│   │   └── AGENTS.md      # API-specific: endpoints, auth
│   └── web/
│       └── AGENTS.md      # Frontend: components, styling
```

Explicit user prompt в чате **override** всё.

---

## AGENTS.md / CLAUDE.md vs project rules

| | Entry (`AGENTS.md` / `CLAUDE.md`) | Project rules |
|--|----------------------------------|---------------|
| Роль | Operational baseline | IDE-specific дополнения (globs, examples) |
| Cursor | `AGENTS.md` | `.cursor/rules/*.mdc` |
| Claude Code | `CLAUDE.md` | `.claude/rules/*.md` |
| Портативность | Любой agent | Среда IDE |
| Активация | Авто при старте сессии | alwaysApply / globs / intelligent |
| Обновление | В том же PR что код | В том же PR что код |

**Практика:** entry = operational baseline. Rules = дополнения среды (globs, examples).

---

## Поддержка entry file

- Обновляйте **в том же PR**, что меняет convention
- Назначьте owner (как для README)
- Держите **< 500 строк**
- Не копируйте entire codebase — ссылайтесь на canonical files

---

## Чеклист

- [ ] Entry в корне: `AGENTS.md` (Cursor) и/или `CLAUDE.md` (Claude Code)
- [ ] Project rules: `.cursor/rules/*.mdc` и/или `.claude/rules/*.md`
- [ ] Секции Always / Ask / Never заполнены
- [ ] Build/test/lint команды проверены и работают
- [ ] Для monorepo — nested entry (`AGENTS.md` / `CLAUDE.md`) где нужно

---

**Назад:** [02-01 · Rules](02-01-rules.md) · **Далее:** [02-03 · Rules vs Skills](02-03-rules-vs-skills.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
