# 05. MCP Catalog — стек harness

**Цель:** понять **какой** external stack в default harness и **зачем** — без пошаговой настройки.

**Setup:** [05-03-required-stack.md](05-03-required-stack.md) · **Предыдущий:** [05-01-mcp.md](05-01-mcp.md) · **Следующий:** [05-03-required-stack.md](05-03-required-stack.md)

---

## Рекомендуемый стек

| Priority | Tool | Где | Зачем |
|----------|------|-----|-------|
| **1** | **Context7** (MCP) | **Cursor global** (marketplace) или **Claude Code plugin** (marketplace) | Актуальная docs **внешних** библиотек |
| **2** | **Qdrant** (CLI) | **В project harness** | RAG по **вашим** project docs — skills, не MCP |

**Правило:** Context7 **не** копируется в repo — один раз на машину (Cursor MCP или Claude Code plugin). Project docs — `/expd-qdrant` + `expa-search`.

---

## Context7 — external library docs

**Зачем:** training data устаревает; Context7 тянет current docs из source repos.

**Когда:** setup framework, API external packages, migrations между major versions.

**Как в harness:** machine rule `$EP_HOME/rules/context7.mdc` — агент сам тянет docs для imports. MCP server — **глобально**: Cursor Settings → MCP или Claude Code plugin marketplace.

**Проверка доступности одна для обеих IDE:** агент **явно** смотрит, виден ли в текущей сессии рабочий Context7-тул (Cursor: namespace `plugin-context7-plugin-context7` с `resolve-library-id` / `query-docs`, или legacy `context7`; Claude Code `mcp__plugin_context7_context7__*`) — не экран настроек конкретной IDE, до которого у агента нет доступа. `DEGRADED` только после failed/absent probe, не «по умолчанию».

**Explicit в prompt:** `Implement X with React Query v5. use context7`

**Не для:** ваших ADR, conventions, internal patterns — это Qdrant.

### Setup (default — Cursor marketplace)

Один раз на машину, вне project harness:

1. **Cursor Settings** → **MCP** (или Marketplace)
2. Найти **Context7** → **Install**
3. Проверка: `context7` — **Connected**

**API key (опционально):** без ключа — free tier; с ключом — выше лимиты.

| Шаг | Действие |
|-----|----------|
| 1 | [context7.com/dashboard](https://context7.com/dashboard) → account → **Create API Key** |
| 2 | **Cursor Settings → MCP → context7** → Edit → вставить API Key |
| 3 | Restart Cursor (`Ctrl+Q`) |

**Не используйте** project `.cursor/mcp.json` для Context7 — дублирует global server.

Smoke: «How do I use TanStack Query v5 mutations?» — агент должен вызвать Context7 tools.

Docs: [context7.com/docs/clients/cursor](https://context7.com/docs/clients/cursor)

### Setup — Claude Code (plugin marketplace)

Context7 в Claude Code ставится как **plugin** (не через project `.mcp.json`):

1. Claude Code → plugin marketplace → найти **Context7** → **Install**
2. Проверка: в списке доступных инструментов сессии видны `mcp__plugin_context7_context7__resolve-library-id` / `query-docs`

Тот же smoke-вопрос, что и для Cursor: агент должен вызвать Context7 tools, а не training data.

---

## Qdrant — project docs RAG

**Primary path:** CLI `$EP_HOME/scripts/qdrant/` + skills — **не** MCP `qdrant-store`.

**Deps:** кэш `npm ci` живёт в `~/.extra-powers/qdrant/deps/` — **не** добавлять
`qdrant:*` и `@xenova/transformers` в root `package.json` app-проекта.
Project-owned `config.project.json` остаётся в
`.extra-powers/scripts/qdrant/`; entrypoint:
`node "$EP_HOME/scripts/qdrant/run.mjs" --root <project>`.

**Project corpus по умолчанию:** `docs/`, `AGENTS.md`, все project `README.md`,
project rules и discovery-whitelist spec-пакетов. README модулей внутри
`src/`, `apps/`, `packages/` индексируются, но исходный код и служебные README
из `.extra-powers` — нет. Code RAG остаётся opt-in. Harness wiki и machine
skills живут в fixed machine collection `extra-powers-harness-docs`, которую
обновляет `/expo-init` или `/expd-qdrant` (`sync-harness`) один раз на fingerprint.

| | Context7 | Qdrant project | Qdrant harness |
|--|----------|----------------|----------------|
| Source | Public library docs | Project indexed content | Machine wiki/skills/rules |
| Где | Cursor global MCP | Project collection | Fixed `extra-powers-harness-docs` |
| Вопрос | «How does library X work?» | «What's our auth pattern?» | «How does expd-execute work?» |
| Invoke | Context7 MCP (auto rule) | `expa-search`, `/expd-qdrant` | `expa-search --profile harness`, `/expo-init` or `/expd-qdrant` |

### Architecture

```mermaid
flowchart LR
    docs[Project docs] --> ingest[.extra-powers/scripts/qdrant/ingest.js]
    ingest --> qdrant[(Qdrant)]
    agent[Cursor Agent] --> search[.extra-powers/scripts/qdrant/search.js]
    search --> qdrant
    user[User] --> syncSkill["/expd-qdrant"]
    syncSkill --> ingest
    agent --> searchSkill["expa-search"]
    agent --> ctx7[Context7 MCP global]
```

**Rules & skills:** `$EP_HOME/rules/qdrant-rag.mdc` · `/expd-qdrant` (user-only) · `expa-search` · `expa-eval`

**Re-index когда:** docs PR / project rules / AGENTS / README, после `expd-spec-init`, после lifecycle → `готово`. **Agent:** static audit, then `sync-project --if-stale --json`; never `ingest` / `--recreate`. If `needs-recreate`, tell the user one command: living overlay → `/expd-qdrant` (project + machine harness collection, no overlay); first harness setup → `/expo-init`. Never offer both as equivalents. Не после каждого plan/execute (`phases/` не в индексе). **Agent on `updated`:** runs `expa-eval`; never tell the user to invoke it by slash.

**CLI reference:** `$EP_HOME/scripts/qdrant/README.md` — commands, config, troubleshooting.

### Почему не Qdrant MCP в default harness

| | CLI | MCP `mcp-server-qdrant` |
|--|-----|-------------------------|
| Embeddings | `Xenova/paraphrase-multilingual-MiniLM-L12-v2` | Другая модель |
| Search | Hybrid vector + keyword | Plain semantic |
| Index | `/expd-qdrant` | `qdrant-store` |

MCP и CLI **не делят** per-project collections (`{repo-slug}-docs`) — query embedding ≠ indexed vectors.

MCP Qdrant — **не использовать** для harness project RAG collections. См. [05-03-required-stack.md](05-03-required-stack.md).

### Почему не hybrid graph DB (Neo4j / Memgraph)

Qdrant делает узкую работу — **semantic recall** над корпусом доков. Отношения между сущностями (initiative → phase → risk → spec §5) живут **в markdown spec-пакетах** как явные ссылки — это наш граф знаний в доступной для нашего масштаба форме (см. [08-01](08-01-spec-driven-dev.md) § Spec package как knowledge graph).

| Что | Где | Способ запроса |
|---|---|---|
| Semantic recall («найди похожее») | Qdrant | Векторный поиск |
| Relationship queries («что зависит от X») | Markdown spec-пакеты | grep / read / reason агентом |

**Не заменять Qdrant на Neo4j/Memgraph:** харнесс — шаблон, клонируемый в разные проекты; каждый dependency в required-stack = выше порог входа. Neo4j тащит JVM и enterprise-лицензию, Memgraph — отдельный C++-бинар. Для semantic recall над десятком файлов на фазу — непропорционально.

**Триггер вернуться:** cross-initiative dependency queries стали рутиной и grep перестал справляться. Тогда — добавить тонкий опциональный граф-индекс над spec-пакетами (Memgraph — in-memory, без JVM, Cypher), **не** заменяя Qdrant. Qdrant остаётся для semantic recall, граф-слой добавляет relationship queries — два разных слоя памяти.

---

**Setup:** [05-03-required-stack.md](05-03-required-stack.md) · **Предыдущий:** [05-01-mcp.md](05-01-mcp.md) · **Следующий:** [05-03-required-stack.md](05-03-required-stack.md)

*Актуализация: июль 2026*
