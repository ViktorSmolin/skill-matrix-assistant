# 00. Landscape: агентная разработка в 2026

**Цель:** понять mental model agent harness и слои настройки Cursor.

**Следующий шаг:** [01-01-agent-modes-and-workflow.md](01-01-agent-modes-and-workflow.md)

---

## Agent harness — три компонента

Cursor (и любой coding agent) работает через **harness** — обвязку вокруг модели:

| Компонент | Что это | Примеры |
|-----------|---------|---------|
| **Instructions** | Системный промпт + правила + skills | `.cursor/rules/`, `AGENTS.md`, Skills |
| **Tools** | Действия агента | Edit files, grep, shell, MCP, subagents |
| **Model** | LLM | Composer, Claude, GPT и др. |

Cursor настраивает harness под каждую модель отдельно. Ваша задача — не «обучать модель», а **дать ей правильный контекст и процесс**.

---

## Слои настройки (что куда класть)

```mermaid
flowchart TB
    subgraph portable [Портативный слой]
        AGENTS[AGENTS.md]
        SpecPkg[.extra-powers/specs/]
        MCP[MCP servers]
        CI[CI / pre-commit]
    end

    subgraph cursor [Cursor-only]
        Rules[.cursor/rules]
        Skills[.cursor/skills]
        Agents[.cursor/agents]
        Hooks[.cursor/hooks]
    end

    portable --> cursor
```

| Слой | Инструмент | Назначение | Портативность |
|------|-----------|------------|---------------|
| Конституция | `.cursor/rules/*.mdc` | Статические стандарты | Cursor-only |
| Операционная память | `AGENTS.md` | Build/test/lint, Always/Ask/Never | Универсально |
| Динамические workflow | `.cursor/skills/` | Многошаговые процессы | Cursor (+ совместимость) |
| Специализация | `.cursor/agents/` | Субагенты с изолированным контекстом | Cursor-only |
| Детерминизм | `.cursor/hooks.json` | Нельзя проигнорировать | Cursor-only |
| Внешний мир | MCP servers | DB, Jira, Sentry, Figma | Универсально |
| Спецификация | `.extra-powers/specs/` | Spec packages | Универсально |

**Принцип 2026:** дорогие и долгоживущие вещи — в портативный слой. Дешёвые и IDE-специфичные — в `.cursor/`.

---

## Context ring

Рядом с полем ввода Agent chat — **context ring** (кольцо контекста). Кликните, чтобы увидеть breakdown:

- system prompt
- tools
- rules
- skills
- MCP
- subagents
- conversation tokens

Когда кольцо заполняется, Cursor суммирует старые turns. **Следите за контекстом** — перегруженное окно = деградация качества (context rot).

**Практика:**
- `alwaysApply` rules — суммарно **< 2000 токенов**
- Skills загружаются динамически — не раздувают базовый контекст
- MCP — включайте только нужное (каждый сервер добавляет overhead)

---

## Что изменилось vs 2024–2025

| Было | Стало (2026) |
|------|--------------|
| `.cursorrules` (один файл) | `.cursor/rules/*.mdc` (модульные правила) |
| Slash commands | Skills (`SKILL.md`) + `/migrate-to-skills` |
| Только inline chat | Plan / Agent / Ask / Debug modes |
| Ручной @-контекст | Semantic search + grep on demand |
| Изолированный IDE | MCP + Background agents + SDK |
| «Промпт = всё» | Harness: rules + skills + hooks + AGENTS.md |

---

## Открытые методологии

| Проект | Фокус | Установка |
|--------|-------|-----------|
| [AGENTS.md](https://agents.md) | Универсальный формат инструкций | Файл в корне репо |
| Spec packages | `.extra-powers/specs/<slug>/` как контекст + `phases/<phase>/spec.md` как contract | [08-02](08-02-feature-packages.md) |

Setup и ядро: [05-03-required-stack.md](05-03-required-stack.md) · [meta README (GitHub)](https://github.com/derx2012/extra-powers/blob/main/README.md)

---

## Чеклист понимания

- [ ] Понимаю разницу Instructions / Tools / Model
- [ ] Знаю, что класть в rules vs AGENTS.md vs skills
- [ ] Знаю про context ring и лимит alwaysApply rules
- [ ] Понимаю: user interface = harness skills; Required stack = Context7 + Qdrant ([05-03](05-03-required-stack.md), [README.md](../README.md))

---

**Назад:** [wiki/README.md](README.md) · **Далее:** [01-01-agent-modes-and-workflow.md](01-01-agent-modes-and-workflow.md)

*Актуализация: июль 2026*
