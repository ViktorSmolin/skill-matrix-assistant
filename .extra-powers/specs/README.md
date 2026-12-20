# Feature spec packages

Многофайловые **spec packages** — source of truth для нетривиальных фич (обычно > 1 дня).

**Язык:** spec package — **русский, коротко, просто**. Пути и commands — как в коде.

**Для пользователя в первую очередь** — файлы фазы: `spec.md` (главный), `purpose.md`, `tests.md`. Стиль: [08-02-feature-packages.md](../wiki/08-02-feature-packages.md) — «Стиль spec (фазы)». Skills: `/expd-spec-init`, `/expd-plan`.

## Расположение

```text
.extra-powers/specs/<slug>/
```

Slug в **kebab-case**.

## Реестр инициатив

Быстрый обзор всех пакетов без semantic search — Qdrant индексирует только корень (см. «Qdrant» ниже), реестр даёт детерминированный список.

**Таблица строк:** [registry.md](registry.md) (protected — project-данные; `--update` не затирает). Пополняет `/expd-spec-init`; колонку «Статус» синхронизирует `/expd-status`. Сводная эффективность по всем пакетам — [cost-rollup.md](cost-rollup.md) (machine-written `sync-cost-rollup.mjs --workspace` после seal фазы).

## Создание

```powershell
/expd-spec-init
```

Или вручную:

```powershell
Copy-Item -Recurse .extra-powers\specs\_template .extra-powers\specs\my-feature
```

При ручном copy — та же чистка, что в `/expd-spec-init` Step 1 (удалить `phases/`, `DESIGN.md.stub`, `_supplements/` из копии).

Фазы создаёт `/expd-plan` (копирует `phases/_template` → `phases/01-my-feature`).

**Optional project baseline:** [`_template/DESIGN.md.stub`](_template/DESIGN.md.stub) — copy to repo root as `DESIGN.md` for greenfield UI (see [08-04](../wiki/08-04-ui-ux-enhancements.md)).

## Структура (единый шаблон `_template/`)

```text
<slug>/
├── index.md, context.md, roadmap.md, status.md   # инициатива / общий контекст
├── risks.md                                      # cross-phase R*; stub в template, R* по факту
├── observations.md                               # находки по ходу работы; stub; agent-maintained
├── cost-summary.md                               # Ручная план §7 + после vs этапы; Δ = после − итого; stub; пишет /expd-status
├── _raw/                                         # опционально: сырьё юзера (create-on-need; не SoT)
└── phases/<phase-slug>/                           # исполнимая фаза
    ├── index.md, purpose.md, analysis.md
    ├── questions.md                              # агент — только если есть open question
    ├── spec.md, status.md, tests.md
    ├── architecture.md, frontend.md, review.md   # агент создаёт по необходимости
    └── _raw/                                     # опционально: сырьё фазы (юзер)
```

Трафареты дополнений — один канон: `_template/_supplements/` (не копия в каждой фазе). Старые `phases/*/_supplements/` — leftover, не обязательный rewrite.

| Уровень | Назначение |
|---------|------------|
| Корень | Результат целиком, roadmap (результат на строку), статус, stubs `risks.md` / `observations.md` / `cost-summary.md` |
| `phases/<slug>/` | Часть результата, решения, задачи, проверка; `purpose.md` — зачем (проверка цели); стоимость — строка в корневом `cost-summary.md` |
| `_raw/` (корень / фаза) | Опциональный user inbox; list→distill→ссылка в init/plan; не SoT — [08-02 § `_raw`](../wiki/08-02-feature-packages.md) |

**Не смешивать:** задачи, проверка, пути, техника — только в `spec.md` фазы. Подробнее: [08-02-feature-packages.md](../wiki/08-02-feature-packages.md) — «Два уровня».

Одна фаза — нормально. Доработки — новая фаза со следующим целым номером в `phases/`, не новый package и не `01.1`. Порядок — строки таблицы. <!-- phase-id-integer-append (sot) -->

Пример: `my-feature/phases/01-my-feature/`.

## Phase workflow

```text
/expd-spec-init → roadmap approved → agent auto sync → initiative в работе
/expd-plan → spec approved → agent auto sync → к реализации
/expd-execute → (verify + review + tests.md внутри); auto → в работе / на тестировании|на ревью
<!-- leftover-gate-in-lifecycle-wiki (sot) -->
(открытый Warning+ без `→ risks.md R*` → не на тестировании / на ревью)
/expo-run-tests → auto на ревью (if tests.md)
/expd-status → готово (user seal; never auto)
```

Качество проверки внутри execute/review (не lifecycle): [wiki 08-02 § Слои качества](../wiki/08-02-feature-packages.md#слои-качества-проверки).

## Профили (глубина заполнения)

| Профиль | Что заполнять | Когда |
|---------|---------------|-------|
| **Light** | короткий `context.md` + `phases/01-*/spec.md` + status + stubs `risks.md` / `observations.md` / `cost-summary.md` | 4–8 часов |
| **Standard** | полный корень + полная фаза | default |
| **Full** | + дополнения plan-phase (`architecture.md`, `frontend.md`) | cross-module, UI — UI-контракт: [08-04](../wiki/08-04-ui-ux-enhancements.md) |

## Команды

| Invoke | Назначение |
|--------|------------|
| `/expd-spec-init` | Инициатива: context, roadmap |
| `/expd-plan` | План одной фазы |
| `/expd-execute` | Реализация фазы |
| `expa-review` | Review diff |
| `expa-write-tests` | План `tests.md` (manual/hybrid; auto в review.md) |
| `/expo-run-tests` | Парный прогон tests.md (phase или file); после N/N auto `на ревью`; user `/expd-status` → `готово` |
| `/expd-status` | User slash: `status.md` + Status в root `roadmap.md` / registry; seals и cost-summary |

## Qdrant

В индекс попадают только discovery-файлы: `specs/README.md`, `registry.md`, и у каждой инициативы — `index.md` + `context.md`. **Не индексируются:** `phases/**`, вложенные папки в slug (например `presentation/`), корневые process-файлы (`roadmap.md`, `status.md`, `cost-summary.md`, `observations.md`, `risks.md`), и **весь `_raw/**`** (`pathContains: "/_raw/"`) — включая `SOURCES.md`. Контракт фазы читается через `@…/phases/<slug>/` в skills, не через `expa-search`.

**Смежные инициативы:** semantic search по корню не гарантирует найти пересечения (формулировки могут не совпасть, а `phases/**` вообще не в индексе). Для «что есть в specs и что с чем связано» — см. [registry.md](registry.md) (детерминированный список) + § Связанные спеки в `context.md`; для пересечений на уровне фазы (`architecture.md`, `spec.md` §4) — grep по путям/модулям в `/expd-plan` Step 4, Qdrant их не видит.

## Правила

- **Drift:** расхождение с `phases/*/spec.md` → сначала spec, потом код.

## Non-goals (осознанно)

Не предлагать снова без нового триггера. Канон deferred-кандидатов: [notes/scaffolding-improvement-candidates.md](../notes/scaffolding-improvement-candidates.md).

| Идея | Почему нет | Триггер к возврату |
|------|------------|--------------------|
| CLI/CI **schema-check** phase `spec.md` (§1–§7 / layout) | Soft gates уже в `/expd-plan` Step 6 и `/expd-execute` Step 1. Скан корпуса (2026-08): layout целый; единственный след — legacy Approved без §7 (grandfather), не mid-execute. Полный semantic schema — overkill | Новые фазы регулярно уходят в Approved без §7 / пустым §5, или нужен жёсткий cost-контракт на CI |

Гайд: [08-02-feature-packages.md](../wiki/08-02-feature-packages.md)
