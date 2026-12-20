# 08. Журнал агентской работы

**Цель:** в проекте с плагином Extra Powers вести короткий дневной след: что делали с агентом, каким способом, сколько примерно стоило бы вручную и сколько заняло с агентом — без мусора и без второго «истинного» счётчика часов поверх SDD.

**Предыдущий:** [08-05 · Аудит прогона](08-05-process-audit.md) · **Следующий:** [09-01 · Bootstrap new](09-01-bootstrap-new-project.md)

**Портативность:** артефакты в runtime-памяти проекта (`.extra-powers/project/agent-logging/`); не в индексе Qdrant. Cursor и Claude Code.

<!-- agent-work-journal-canon -->

---

## Зачем

Уже видно результат работы (код, ревью) и стоимость фаз SDD (`cost-summary.md`). Почти не видно повседневную работу с агентом вне SDD и сводку «за день» человеку. Журнал — читаемый локальный след, не телеметрия в облако.

## Где лежит

```text
.extra-powers/project/agent-logging/
  YYYY-MM-DD--{actor}.md        # шард текущего месяца (один человек — один файл дня)
  archive/
    YYYY/
      MM/
        YYYY-MM-DD--{actor}.md  # закрытые месяцы
```

Один **шард** на пару *(локальный календарный день, actor)*. Actor: `--actor` или slug из `git user.email` (local-part до `@`, lowercase). Нет email → CLI exit 2 (`ACTOR_REQUIRED`). Нет legacy flat `YYYY-MM-DD.md`. Не `dd-mm-yyyy`, не подпапка на день в корне.

### Легаси `.extra-powers/project/logs/`

До этого канона журнал жил в `.extra-powers/project/logs/` — имя слишком часто уже занято generic `logs/` в чужом `.gitignore`. Старые day-шарды (hot и `archive/`) остаются на прежнем месте физически: их никто не переносит и не копирует. `journal-read` и всё, что читает шарды дня (cost-witness ревью, `journal-archive`), объединяют обе папки в один журнал дня: для разных actor — оба шарда, для одного actor приоритет у новой папки. Первая запись `journal-append` в день, где у этого actor ещё есть только легаси-шард, **копирует** легаси-файл в `agent-logging/` и уже туда дописывает — утренние строки не пропадают. `logs/` только **read-only**: `journal-append` туда больше не пишет, `journal-archive` эту папку не архивирует дальше — со временем она естественно перестаёт расти.

## Архив

Закрытые календарные месяцы (строго прошлый `YYYY-MM` относительно локального «сегодня») переносятся в `agent-logging/archive/YYYY/MM/`. Триггер: автоматически в начале `journal-append` / `journal-read` (сбой архивации не валит запись/чтение). Вручную:

```bash
node "$EP_HOME/scripts/project-state/journal-archive.mjs" --root "$PROJECT_ROOT" --json
```

`--dry-run` / `--as-of YYYY-MM-DD` — для проверки. Коллизия цели → skip + warn, без overwrite. Не править `archive/` руками / Write. Легаси `logs/archive/` этой командой не пополняется.

Каталог `.extra-powers/project/` — protected runtime: install его не копирует и не затирает. Writers по подпапкам: `scan/` — только `expo-scan`; `process-audit/` — только `expd-audit`; `glossary/` — `expd-spec-init` (primary) + `expd-plan` (append verified); `agent-logging/` — writer журнала (поставка skill/CLI — отдельная фаза harness; канон формата — этот документ); легаси `logs/` — read-only, без writer. Не писать flat и не внутрь чужой подпапки.

Дневники не в Qdrant: `pathContains: "/agent-logging/"` и `"/logs/"` в project profile. Папки **не** добавлять в `include`.

## Единица записи

Осмысленная задача или сессия работы над проектом — не каждый ход чата и не каждый tool-call.

**Напоминание (hooks):** нет шарда **текущего actor** за день **или** idle ≥30 мин после последней строки **его** шарда → короткий `additional_context`. На старте новой сессии (Cursor `sessionStart`, Claude `SessionStart`) напоминание печатается **всегда**, не дожидаясь idle-порога — новая сессия не помнит контекст прошлой. В середине сессии (Cursor `preToolUse`, Claude `UserPromptSubmit`) — обычный idle-gate ≥30 мин. Хук **не** пишет журнал и не выдумывает суть. Process-скиллы (execute / debug / autopilot) явно проверяют: после осмысленной работы — `journal-append` или coalesce.

**Edit-nudge safety-net:** второй, независимый slot — если ход с правкой закрывается без следующего prompt (idle-нудж выше не успевает сработать), Cursor `stop`/Claude `Stop` блокирует конец хода напоминанием, кроме случаев с активным work-ownership lease (SDD execute). Канон — [06-01](06-01-hooks.md) «Edit-nudge safety net».

**Не журналируем:** короткие Ask/вопросы без правок и без явной задачи; полный transcript; секреты и содержимое промптов.

**Coalesce:** ключ `(actor, task-key)` — несколько связанных ходов одной задачи у того же actor → **одна** запись (обновить суть / время / часы), не новая строка на каждый turn; чужой actor не затирает строку.

## Persist файла дня

| Ситуация | Поведение |
|----------|-----------|
| Файла нет | создать с заголовком дня + первая запись |
| Файл есть, валидный | append новой записи или обновить строку при coalesce — **не** silent full replace всего дня |
| Параллельные писатели | не затирать чужие строки дня |
| Битый markdown / нет структуры | не silent overwrite; STOP / починить (деталь writer) |

Semantic coalesce и file persist — разные оси; обе обязательны.

## Поля записи

| Поле | Обязательно | Смысл |
|------|-------------|--------|
| Время | да | локальное `HH:MM` или интервал |
| Суть | да | одно предложение |
| Способ | да | `sdd` + путь к пакету/фазе **или** тип: `chat-fix` / `chat-other` / `debug` / … |
| Вручную | да | контрфакт: часы **на ту же работу без агента** (метка `оценка`) **или** `н/д` — **не** время промпта / лога / slash |
| С агентом | да | часы **или** `н/д` (wall-clock паузы не считать) |
| Источник агент-часов | да | `cost-summary` / `lease` / `оценка` / `н/д` — **нельзя опустить**; **не** описание диффа |

**Инвариант:** если в «С агентом» стоит число часов — источник **не** `н/д` (минимум `оценка`, иначе `cost-summary` / `lease`). Если источник `н/д` — в «С агентом» тоже `н/д`, не число. Запрет строки вида `2ч` + источник `н/д`.

**Антипаттерн:** `0.05 (запрос/лог/slash)` ≪ `0.25` агента — это время участия человека в чате, не «вручную». Обычно manual ≥ agent. Редкий invert (`manual < agent`, оба числа) — только с `--manual-faster-why`; в ячейке «Вручную» видно `manual быстрее: …`. Без why CLI → exit 2.

Запрет: правдоподобный ноль вместо «н/д»; wall-clock паузы как «труд»; второй ledger часов вместо ссылки на SDD `cost-summary` / lease; свободный текст в `--agent-basis` / `--manual-basis` (только enum).

При `способ=sdd` — ссылка на пакет/фазу; можно опустить `--agent-hours` при basis `cost-summary`|`lease` (CLI resolve) или явно `н/д` + `н/д`.

## Как писать

Только CLI — **не** править `project/agent-logging/**` (и легаси `project/logs/**`) вручную / Write. Сначала схема:

```bash
node "$EP_HOME/scripts/project-state/journal-append.mjs" --schema
```

Запись:

```bash
node "$EP_HOME/scripts/project-state/journal-append.mjs" --root "$PROJECT_ROOT" \
  --time "14:10-15:20" --summary "одно предложение" \
  --method "sdd|.extra-powers/specs/slug/phases/01-x/" \
  --manual-hours "4" --manual-basis "оценка" \
  --agent-hours "1.2" --agent-basis "cost-summary" \
  --task-key "stable-task-id" --json
```

`--time` — из реальных часов на момент записи (`date +%H:%M` / `Get-Date -Format HH:mm`), не реконструкция по памяти хода; для работы, пропущенной в свой день, — `--day YYYY-MM-DD` и время из факта (mtime изменённых файлов, git log, таймстемп сессии), не оценка на глаз.

Опционально `--actor NAME` (CI / override). Без него — slug из `git -C "$PROJECT_ROOT" config user.email`. Совпадение `(actor, task-key)` — обновить строку (coalesce); иначе append. Битый шард — exit 2, не overwrite. Колонки `task-key` и `actor` — для coalesce; человеку можно игнорировать при чтении. `journal-read` склеивает все шарды дня.

## Как читать

```bash
node "$EP_HOME/scripts/project-state/journal-read.mjs" --root "$PROJECT_ROOT" \
  --from 2026-09-01 --to 2026-09-04 --json
```

Агенту не загружать markdown дня целиком через Read, если достаточно `journal-read`.

## Пример дня

```markdown
# Журнал 2026-09-04

<!-- owner: agent-work-journal — writer: harness journal skill/CLI; do not write from unrelated skills -->

| Время | Суть | Способ | Вручную | С агентом | Источник агент-часов | task-key | actor |
|-------|------|--------|---------|-----------|----------------------|----------|-------|
| 14:10–15:20 | Контракт дневного журнала в wiki | sdd `.extra-powers/specs/agent-work-journal/phases/01-journal-contract/` | 4ч (оценка) | 1.2ч | cost-summary | contract-01 | alice |
| 16:00 | Быстрый фикс битой ссылки в README | chat-fix | 0.3ч (оценка) | 0.2ч | оценка | readme-link | alice |
```

Файл: `2026-09-04--alice.md`.

## Связь с SDD cost

Журнал **не** заменяет `cost-summary.md` и §7 ручной оценки фаз. Для SDD он указывает на пакет; арифметика эффективности остаётся в cost.

### Seal → готово (указатель)

<!-- seal-ready-pointer (sot) -->

При механическом seal фазы (`sync-phase-finish` → `готово`) CLI дописывает строку-указатель:

| Поле | Значение |
|------|----------|
| Способ | `seal` (не `sdd\|…`) |
| Вручную / С агентом / Источник | `н/д` |
| Суть | путь к `.extra-powers/specs/<slug>/cost-summary.md` (Δ и итог там) |
| task-key | `seal-<slug>-<phase>`; cascade инициативы — `seal-<slug>` |

Если после seal все фазы пакета `готово` — вторая строка cascade со ссылкой на `cost-rollup.md` / `## Итог`. Промежуточные статусы SDD в журнал **не** пишутся. `method=seal` **не** считается journal witness для «Ревью человеком». Сбой журнала (нет actor) — fail-open: seal lifecycle не откатывается.

## Do NOT

- Логировать промпты, секреты, полный чат
- Писать Ask-one-liner без осмысленной работы
- Silent full replace файла дня
- Добавлять `project/agent-logging` (или легаси `project/logs`) в Qdrant `include`
- Выдавать оценку за измерение без метки источника
- Периодный rollup «за неделю» как обязательную часть первой поставки (вне этого канона)

---

**Назад:** [08-05 · Аудит прогона](08-05-process-audit.md) · **Далее:** [09-01 · Bootstrap new](09-01-bootstrap-new-project.md) · [Оглавление](README.md)
