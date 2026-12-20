# 06. Hooks — детерминированная автоматизация

**Цель:** настроить скрипты, которые агент не может проигнорировать.

**Предыдущий:** [05-03 · Required stack](05-03-required-stack.md) · **Следующий:** [07-01 · Prompt Patterns](07-01-prompt-patterns.md)

<!-- hooks-not-cursor-only (sot) -->
**Портативность:** Cursor и Claude Code. Скрипт состояния один (`process-compass.mjs`); конверты хуков разные, их не копируют байт в байт.

---

## Rules vs Hooks

| | Rules / Skills | Hooks |
|--|---------------|-------|
| Enforcement | Soft (агент может ignore) | **Hard** (блокирует/модифицирует) |
| Trigger | Session / relevance | Specific events |
| Use case | Guidelines | Security, lint gates, loops |

---

## Locations

| Scope | Config | Scripts |
|-------|--------|---------|
| Cursor plugin | packed `hooks/hooks.json` | `hooks/*` (Node git deny + process-compass + after-edit + stop) |
| Claude plugin | packed `hooks/hooks.json` | `session-context-claude.mjs` (process-compass + journal-nudge, один процесс); `PreToolUse` `Read\|Grep\|Glob\|Bash\|PowerShell\|Write\|Edit\|MultiEdit` через `approve-pretooluse-claude.mjs` (git-deny + no-go zone на чтение и запись + DB egress + запрет прямой записи security overlay и записи масок маскировки + output redaction + prompt-injection warn, один процесс); `PostToolUse` `Write\|Edit` gates; `Stop` turn-end |
| Project (не overlay) | `.cursor/hooks.json` | `.cursor/hooks/*` |

Machine plugin — канон harness. Project overlay `/expo-init` хуки не копирует.

**Journal nudge:** Cursor `sessionStart` через `journal-nudge-cursor.mjs`, на `preToolUse` тот же текст отдаёт единый хук контекста `approve-prompt-injection-cursor.mjs` (Cursor передаёт агенту один `additional_context` на вызов инструмента — второй хук с контекстом перезаписал бы первый); Claude `SessionStart`/`UserPromptSubmit` через единый `session-context-claude.mjs` (совмещает nudge-текст с process-compass в одном процессе) — оба поверх общего helper `scripts/project-state/journal-nudge-text.mjs`. Nudge если **нет шарда текущего actor** за день **или** с последней строки **его** шарда прошло ≥30 мин (idle); чужой actor не гасит напоминание. На `sessionStart`/Claude `SessionStart` (`--session-start`) напоминание печатается **всегда**, без idle-gate — новая сессия не ждёт порог. Не `stop` / не `followup_message`. Канон журнала: [08-06](08-06-agent-work-journal.md).

**Edit-nudge safety net:** второй, независимый slot рядом с cadence-нуджем выше — ловит ход без следующего prompt, где idle/sessionStart-нудж не успевает сработать. Cursor `afterFileEdit` (без matcher) + Claude `PostToolUse` `Write|Edit|MultiEdit|NotebookEdit` — `journal-edit-marker-*.mjs` тихо (fail-open) пишет маркер «была правка». Второй элемент Cursor `stop` / Claude `Stop`, рядом с `autopilot-turn-end-stop*.mjs` — `journal-edit-nudge-stop-*.mjs` через CLI `scripts/project-state/journal-edit-marker.mjs check` блокирует (exit 2) только если правка новее последней строки журнала **и** в этом worktree сейчас не held/paused ни один work-ownership lease; иначе тихий allow. Блок сразу консьюмит маркер (не повторяется на следующем ходу без новой правки). Канон журнала: [08-06](08-06-agent-work-journal.md).

**Git (agent):** Cursor — hard-deny через `preToolUse` + `approve-destructive-cursor.mjs` (Node; Win/Mac без Git Bash), позиционирован раньше `approve-output-redaction-cursor.mjs` в том же массиве. Claude — hard-deny через единый `approve-pretooluse-claude.mjs` (matcher `Read|Grep|Glob|Bash|PowerShell`, шаг 1 из 5; тот же смысл политики). Quote/nested wrappers (`bash -c "git …"`, `& '…\git.exe'`) ловятся quote-strip. Плюс prose в rules (`security`). Агент не исполняет мутации git; при необходимости печатает команду пользователю. Разрешены read-ish (status, diff, log, show, blame, fetch) и индексные: `add`, `restore --staged`/`-S` — только если без `--worktree`/`-W`, иначе (как и голый `restore`) deny. Вне scope: `-EncodedCommand`, `$(which git)`, конкатенация строк без литерала `git`.

**DB egress (agent):** тот же общий `check-db-host.mjs` для обоих IDE — Cursor `preToolUse` + `approve-db-egress-cursor.mjs`, Claude тот же `approve-pretooluse-claude.mjs` (шаг 3 из 5); deny подключения к remote-хосту вне loopback/RFC1918/Docker/project-overlay `dbHostAllowlist`. На Cursor — тот же ordering-constraint, что у git-deny выше.

**Prompt-injection warn / external marking (agent, non-blocking):** общий CLI `scan-injection.mjs` для обоих IDE — Cursor `preToolUse` + `approve-prompt-injection-cursor.mjs`, Claude тот же `approve-pretooluse-claude.mjs` (шаг 5 из 5, последний и без `failClosed`); Read/Grep(одиночный явный файл) считает два независимых сигнала за один вызов: pattern-предупреждение по `injectionPatterns` (best-effort regex, обходим) и безусловная пометка «данные, не инструкция» по `externalContentPaths` (default `_raw/**`, не зависит от совпадения паттерна). Всегда `allow` — этот слой никогда не blocks, только добавляет `additionalContext` (Claude) / `additional_context` (Cursor — `agent_message` при `allow` Cursor агенту не передаёт); любая внутренняя ошибка (включая сбой `spawnSync`) — тоже `allow`, без сообщения (fail-open, без `failClosed` в wiring). На Cursor `beforeReadFile` этого слоя нет: у события нет канала к агенту, поэтому файлы, прикреплённые в чат через `@`, предупреждения не получают; на `preToolUse` слой стоит после `approve-nogo-zone-cursor.mjs` — deny из no-go-zone хука не перекрывается.

<!-- cursor-hook-stdin-bom-windows (sot) -->
<!-- cursor-pretooluse-before-beforeshellexecution (sot) -->
**Cursor: `preToolUse` выполняется раньше `beforeShellExecution`.** Живой Cursor "Hooks" Output-лог (подтверждено 2026-09-21) показывает, что `preToolUse` для той же команды всегда срабатывает первым, и его `updated_input` (переписанная команда) становится `command`, который видит `beforeShellExecution`. `approve-output-redaction-cursor.mjs` висит на `preToolUse` и переписывает **каждую** Shell-команду в base64-обёртку вокруг `redact-run.mjs` — любой `beforeShellExecution`-хук, который должен видеть сырой текст команды (git-deny, DB egress), либо переносится на `preToolUse` раньше этой записи, либо никогда не увидит реальную команду. Локальная симуляция одного хука через `spawnSync` этот баг не ловит (видна только межхуковая цепочка внутри живого Cursor) — та же verification-constraint, что у BOM ниже.

**Windows: BOM во входе хука.** На Windows Cursor пишет JSON payload хука в stdin с ведущим UTF-8 BOM (`﻿`) — `JSON.parse` без strip падает на этом байте детерминированно (не гонка чтения). Любой хук, который парсит stdin как JSON (`approve-destructive-cursor.mjs`, `adversarial-after-review-edit.mjs`, `autopilot-turn-end-stop*.mjs`, `tests-format-after-edit.mjs`, `journal-nudge-cursor.mjs`, `session-context-claude.mjs`, `journal-edit-marker-*.mjs`, `journal-edit-nudge-stop-*.mjs`), снимает BOM перед `JSON.parse`. Хуки, которые только дренируют stdin без парсинга (`journal-nudge-cursor.mjs`, `process-compass-cursor.mjs`), не затронуты. Синтетический repro через `spawnSync({ input })` этот баг не ловит — верификация только живым прогоном через сам Cursor.

---

## hooks.json format

```json
{
  "version": 1,
  "hooks": {
    "afterFileEdit": [
      {
        "command": ".cursor/hooks/remind-format.sh"
      }
    ],
    "beforeShellExecution": [
      {
        "command": ".cursor/hooks/approve-network.sh",
        "matcher": "curl|wget",
        "failClosed": true
      }
    ]
  }
}
```

### Hook definition fields

| Field | Назначение |
|-------|------------|
| `command` | Script path |
| `type` | `"command"` (default) or `"prompt"` |
| `timeout` | Seconds |
| `matcher` | JS regex filter |
| `failClosed` | Block on hook failure |
| `loop_limit` | For stop/subagentStop loops |

---

## Common events

| Event | Когда | Output |
|-------|-------|--------|
| `sessionStart` | Старт сессии | `additional_context` (journal nudge: всегда, без idle-gate; fail-open) |
| `sessionEnd` | Конец сессии | — (fire-and-forget; не для nudge агенту) |
| `beforeShellExecution` | Before terminal command | `permission`, `user_message` |
| Cursor `beforeReadFile` | Before file read (content barrier) | `permission`, `user_message` — no-go zone deny (blocking); канала к агенту при `allow` нет; Claude has no read-time equivalent, enforced via `PreToolUse` matcher instead |
| `beforeMCPExecution` | Before MCP call | `permission`, `user_message`, `agent_message` — Cursor: `agent_message` при `allow` агенту не доходит, поэтому пометка внешнего источника откладывается и уходит в `additional_context` на `postToolUse` того же вызова; сервер опознаётся по `mcp_server_name` (ключ в `mcp.json`), в `trustedMcpServers` — точное имя сервера без `*`; ответ всегда валидный `allow` (невалидный блокирует MCP-вызов) |
| `preToolUse` / `postToolUse` | Any tool | `permission`, `updated_input`, `additional_context` (Cursor: journal-nudge на `preToolUse` рядом с process-compass) |
| Claude `UserPromptSubmit` / `SessionStart` | Ход и compact/resume/startup | `additionalContext` (в т.ч. process-compass + journal nudge) |
| `afterFileEdit` | After file write | — |
| `beforeSubmitPrompt` | Before prompt sent | `continue`, `user_message` — не поддерживает `additional_context`, подтверждено `cursor.com/docs/hooks`; вход `prompt`. Подтверждение запроса исключения из защиты: первое «да» — `continue: false` + `user_message` с точным значением, второе записывает исключение (Claude — `UserPromptSubmit`: `decision: "block"` + `reason`, затем `systemMessage`). Раньше него — снятие заражения сессии: фраза человека «снять заражение» — показ источников тем же каналом, второе «да» в течение 5 минут снимает показанные записи; агенту запуск этих хуков и правка состояния заражения закрыты всегда |
| Cursor `preCompact` | Сжатие контекста (`trigger: "auto"\|"manual"`) | `user_message` — наблюдательный, срабатывает на `auto` и `manual` триггер сжатия — не блокирует и не впрыскивает контекст |
| `subagentStart` / `subagentStop` | Subagent lifecycle | `permission`, `followup_message` |
| `stop` | Agent completion | `followup_message` (grind loop; autopilot-turn-end — не journal) |

---

## Command hook example

```bash
#!/bin/bash
input=$(cat)
command=$(echo "$input" | jq -r '.command // empty')

if [[ "$command" =~ curl|wget ]]; then
  echo '{
    "permission": "ask",
    "user_message": "Network request detected. Review before continuing."
  }'
  exit 0
fi

echo '{ "permission": "allow" }'
```

Exit codes:
- `0` — success
- `2` — block action
- Other non-zero — fail open (unless `failClosed: true`)

**Make scripts executable:** `chmod +x .cursor/hooks/*.sh`

---

## Grind loop pattern

Agent работает пока tests не pass:

```json
{
  "version": 1,
  "hooks": {
    "stop": [{ "command": ".cursor/hooks/grind.sh", "loop_limit": 5 }]
  }
}
```

Hook возвращает `followup_message` для продолжения. Полезно для:
- Fix until tests pass
- Iterate UI until matches mockup
- Any verifiable goal

Пример из [Cursor blog](https://cursor.com/blog/agent-best-practices).

---

## Prompt hooks

Для lightweight policy без scripting:

```json
{
  "type": "prompt",
  "prompt": "Is this shell command safe? Only allow read-only ops. Input: $ARGUMENTS",
  "timeout": 10
}
```

Prefer command hooks когда нужен deterministic auditable behavior.

---

## Matchers

JavaScript regex (не POSIX):

```json
"matcher": "curl|wget|nc "
```

**Tip:** начните без matcher, убедитесь что hook работает, потом добавьте filter.

---

## Активация harness hooks

1. `chmod +x .cursor/hooks/*.sh` (Unix / Git Bash)
2. `.cursor/hooks.json` — machine-owned runtime из plugin; legacy project copy
   не является частью overlay `/expo-init` — см.
   `$EP_HOME/hooks/README.md`
3. Restart Cursor or save hooks.json
4. Check Hooks tab in Settings / Hooks output channel
5. Claude Code: plugin `hooks/hooks.json` — `UserPromptSubmit` / `SessionStart` (`compact|resume|startup`), `PreToolUse` (`Bash|PowerShell`), `PostToolUse` (`Write|Edit`), `Stop`; не копия Cursor JSON; команды — exec-form `node` + `args`

<!-- mechanical-gate-enforcement-wiki (sot) -->
**tests.md формат:** Cursor `afterFileEdit` → `tests-format-after-edit.mjs` (`failClosed`); Claude `PostToolUse` `Write|Edit` → тот же gate (exit 2); плюс corpus-pass в `audit/run.mjs` (все `specs/*/phases/*/tests.md`) — не зависит от чтения execute/run-tests.

---

## Чеклист

- [ ] Critical security в hooks, не только rules
- [ ] Scripts executable, dependencies verified (jq, etc.)
- [ ] `failClosed: true` для security gates
- [ ] Tested by triggering real event
- [ ] Matchers tested separately

---

**Назад:** [05-03 · Required stack](05-03-required-stack.md) · **Далее:** [07-01 · Prompt Patterns](07-01-prompt-patterns.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
