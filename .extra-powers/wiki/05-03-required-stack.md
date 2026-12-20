# 05. Required stack

**Цель:** единый стек harness: Context7 и Qdrant можно деградировать; без индекса работа идёт с пометкой и одной командой починки.

**Предыдущий:** [05-02-mcp-catalog.md](05-02-mcp-catalog.md) · **Следующий:** [06-01-hooks.md](06-01-hooks.md)

**Preflight (agent):** `$EP_HOME/skills/expd-plan/references/required-stack-preflight.md`

---

## Mental model

```mermaid
flowchart LR
  user[User slash expo-* / expd-*] --> preflight[Step0 Required stack]
  preflight -->|Qdrant fail or empty collection| deg[DEGRADED continue]
  preflight -->|CLI lacks collection-status| stale[plugin STALE continue]
  preflight -->|Qdrant ready| qpass[Qdrant ready]
  stale --> harness[Harness skills]
  deg --> harness
  qpass -->|C7 fail| c7[Context7 DEGRADED continue]
  qpass -->|C7 ok| harness
  c7 --> harness
```

Context7 при недоступности **после failed probe** даёт `DEGRADED` и не блокирует процесс. Qdrant при
недоступном сервере или пустой project-коллекции **после failed ensure / status≠ready** — тот же класс `DEGRADED`:
работа продолжается, решения без RAG помечают, человеку одна команда. Remote —
локально или к администратору; local — Docker или починка по `ensure`; нет
коллекции — живой overlay → только `/expd-qdrant` (project и машинная коллекция, без overlay); первый
setup harness → только `/expo-init`. Не предлагать обе как равнозначные.
Нет subcommand `collection-status` в живом CLI — `plugin=STALE`, **не** Qdrant DEGRADED.
<!-- collection-status-missing-is-stale (sot) -->
Рассинхрон установленного plugin и SoT в sources виден в том же preflight
(`plugin=STALE`) и **не** STOP стека; pack по-прежнему руками.
`plugin=SKIP` / `template=SKIP` (нет SoT для plugin; для template — нет in-root и нет plugin seed) — compare не бежал или seed недоступен:
без баннера рассинхрона; не утверждать MATCH.

---

## Компоненты стека

| # | Компонент | Уровень | Проверка | Если недоступен | Setup |
|---|-----------|---------|----------|-----------------|-------|
| 1 | **Context7** | Машина — MCP (Cursor global или Claude Code plugin), рекомендуется | Тул виден и отвечает в текущей сессии **после probe**: Cursor `plugin-context7-plugin-context7` (`resolve-library-id` / `query-docs`) или legacy `context7`; Claude Code `mcp__plugin_context7_context7__*` | `DEGRADED` **только после** failed probe: vendored docs / training data, пометка «без Context7» | [05-02 § Context7](05-02-mcp-catalog.md) |
| 2 | **Qdrant CLI** | Machine runtime + project collection; local Docker или remote Cloud/VPS | Agent preflight: только `scripts/qdrant/run.mjs` `ensure` PASS **и** коллекция с точками; нет `collection-status` в CLI → `plugin=STALE`, не DEGRADED; выдуманный `ensure.mjs` ≠ DEGRADED | **DEGRADED** если сервер/пустая коллекция после канонического ensure/status; нет subcommand — STALE | живой overlay → `/expd-qdrant`; первый setup → `/expo-init` |

**Интерфейс пользователя:** только `/expo-*` / `/expd-*`. Context7 — не user workflow.

Preflight запускает `ensure` и `collection-status --json`, но **не** write-ingest и **не** считает `info --json` живой коллекцией. Agent if-stale (`sync-project --if-stale`) — не preflight: только гейты корпуса / search stale. Drop и пустой индекс при живом overlay — `/expd-qdrant` (или confirm лёгкого Phase B в конце update-`/expo-init` при probe missing/empty); первый подъём harness — `/expo-init`; не обе как меню. Явная просьба re-index / drift на `ready` тоже `/expd-qdrant`.

Local mode использует `http://localhost:6333`. Первый `ensure` при живом Docker
создаёт shared compose-проект `harness-qdrant` (контейнер `harness-qdrant`, образ
из ship `docker-compose.yml`, volume `qdrant_data`) и ждёт health; холодный
`docker pull` образа идёт с отдельным конечным бюджетом, health-wait — коротким.
Корень HTTP — JSON, не UI: агент не открывает Qdrant в браузере (`qdrant-rag.mdc`).
Remote mode задаётся через `QDRANT_URL` и
`QDRANT_API_KEY`: `ensure` выполняет authenticated health-check и никогда не
запускает Docker. Публичный Cloud/VPS endpoint должен использовать HTTPS/TLS
и API key; секрет не хранится в project config.

**IDE entry после overlay:** Cursor — `AGENTS.md` + `.cursor/rules/`; Claude Code —
`CLAUDE.md` + `.claude/rules/`. Дефолтный project-корпус Qdrant индексирует оба
набора (отсутствующий путь — no-op).

---

## Preflight Step 0

Перед plan / execute / `/expo-init` агент выполняет preflight из `$EP_HOME/skills/expd-plan/references/required-stack-preflight.md`.

При недоступности Context7 **после failed probe** — `DEGRADED` и continue. При недоступности Qdrant
или пустой коллекции **после failed ensure / status≠ready** — `DEGRADED` и continue, не скрывать и не считать PASS.
Не ставить DEGRADED «по умолчанию», при неуверенности или из‑за неканонического пути CLI.
Нет команды `collection-status` у установленного CLI — `plugin=STALE`, не DEGRADED.

---

## Что harness не документирует

Список optional MCP и запрет Qdrant MCP для project collections — канон в [05-01-mcp.md](05-01-mcp.md). Кратко: команда может ставить сторонние MCP вне процесса; **не** использовать Qdrant MCP для harness collections ([05-02](05-02-mcp-catalog.md)).

---

## UI-процесс (фиксированный — без UI MCP)

| Шаг | Механизм |
|-----|----------|
| Plan | `frontend.md` Tier 1 + § UX decisions + runnable `preview/` via `expa-ui-preview` (`$EP_HOME/skills/expd-plan/references/frontend-ux.md`, § E–F) |
| Baseline | § Design source: kit paths / `DESIGN.md` / `generic` |
| Execute | pack `frontend-web` (если установлен) + Tier 2 / `preview/` + kit map (`expa-ui-preview` if missing) |
| Review | § G + embedded Vercel WIG (fetch URL, not MCP) |
| Manual QA | `tests.md` — `/expo-run-tests` |

Figma — только URL/text в § Design source, без Figma MCP.

Подробнее: [08-04-ui-ux-enhancements.md](08-04-ui-ux-enhancements.md)

---

## Условно (не альтернативный стек)

| Элемент | Смысл |
|---------|-------|
| `DESIGN.md.stub` | Optional copy в корень проекта; gate = § Design source в `frontend.md` |
| `architecture.md` / `frontend.md` | По типу фазы (триггеры plan-phase) |
| `tests.md` | Когда manual §6 / UI / logged deviation |
| Context7 API key | Free tier OK |
| `designmd lint` | Optional verify после правки DESIGN.md |
| `review.md` § Delegation | Optional секция лога |
| `_template/_supplements/` | Канон agent stencils; в пакет и фазу не копировать |

---

**Назад:** [05-02 · MCP Catalog](05-02-mcp-catalog.md) · **Далее:** [06-01 · Hooks](06-01-hooks.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
