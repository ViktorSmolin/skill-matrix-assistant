# 08. Feature spec packages

**Цель:** использовать multi-file **spec packages** в `.extra-powers/specs/` как contract на фичу — с lifecycle, verification и harness process skills.

**Предыдущий:** [08-01-spec-driven-dev.md](08-01-spec-driven-dev.md) · **Следующий:** [08-04-ui-ux-enhancements.md](08-04-ui-ux-enhancements.md)

**Портативность:** по умолчанию — артефакты `.extra-powers/` в git app-репозитория; альтернатива — осознанное исключение из индекса родителя (`.gitignore`, `.git/info/exclude`) с отдельным версионированием — см. § «Портативность и durability» ниже.

**Происхождение:** адаптация паттерна ZooCode (roadmap-пакеты + orchestrator/scribe) для Cursor без `.roomodes`.

## Портативность и durability

<!-- durability-outside-app-git (sot) -->

| Сценарий | Когда | Durability |
|----------|-------|------------|
| **В git parent** | default — `.extra-powers/` tracked в app-репо | коммиты приложения |
| **Вне git parent** | осознанный выбор: `.gitignore` или `.git/info/exclude` | **обязательно** отдельная история; иначе единственная копия на диске |

**Риски «вне git parent»:** `git clean -fdx`, рекурсивное удаление каталога на диске, смена машины, переустановка IDE — specs, `_raw` и process-артефакты исчезают без следа в истории parent-репо. Это не «протухший Qdrant» и не баг harness.

**Рекомендованный паттерн:** standalone **nested git** с корнем `.extra-powers/` (не submodule parent-репо): свои коммиты и опциональный private `remote`. Parent по-прежнему может игнорировать папку — nested repo живёт отдельно.

```bash
cd .extra-powers
git init
git add .
git commit -m "Initial .extra-powers snapshot"
# опционально: git remote add origin <private-url> && git push -u origin main
```

**Не обязательный шаг `/expo-init`:** harness не создаёт nested repo автоматически; выбор и remote — человек. Автоматизация init — отдельная инициатива, если понадобится.

---

## Короткий ответ

| Вопрос | Ответ |
|--------|--------|
| **Что это?** | Папка `.extra-powers/specs/<slug>/`: root context/roadmap + `phases/<phase>/spec.md` |
| **Зачем?** | Persistent memory между сессиями; меньше context blindness |
| **Когда?** | Фичи > 1 дня (или > few hours) |
| **Как создать?** | `/expd-spec-init` (overlap — live `expa-search` по registry/index или DEGRADED registry dump (`overlap-init.mjs --dump-registry`), agent-суждение по смыслу; <!-- overlap-template-stamp-wiki (sot) --> дрейф `_template/` — `template=` в preflight; <!-- spec-corpus-refresh (sot) --> init/autopilot вызывают `ensure-spec-corpus` — обновляют `_template`/wiki/releases/README **без** полного `/expo-init`) или `cp -r .extra-powers/specs/_template …` + сразу удалить из копии `phases/` и `DESIGN.md.stub` (как init Step 1) |
| **Process?** | `/expd-spec-init` → `/expd-plan` (approve → auto `к реализации`) → `/expd-execute` → `/expo-run-tests` (if `tests.md`) → auto `на ревью` → user `/expd-status` → `готово` (последняя фаза cascade → initiative `готово`); auto never → `готово` без seal |
| **Свой формат?** | Да — если сохранены функции (scope, verify, status lifecycle) |

---

## Проблема

Один длинный чат или один `SPEC.md` даёт **internally coherent**, но неверный план: несуществующие paths, нарушение conventions, «готово» без проверок. Discovery (Qdrant, `explore`) ищет факты; `/expd-plan` Step 5c — **falsification** черновика на нетривиальной фазе (content-триггер: 2+ packages, новый API, граница модуля, UI/схема, смена контроля инструкций — не только факт supplements) перед approval — см. `$EP_HOME/skills/expd-plan/references/plan-review.md`. Конфликт UC / product term vs brownfield → `questions.md` + blocker, **не** переписывать §1/§4 под код (anti-pattern: «ТОРО»:=`dateTo`).

**Spec package** разделяет артефакты:

```mermaid
flowchart LR
    index[index.md] --> purpose[purpose.md]
    purpose --> analysis[analysis.md]
    analysis --> spec[spec.md]
    analysis -.-> questions[questions.md]
    questions -.-> spec
    spec --> planReview[plan review pass]
    planReview --> approve[spec approved]
    approve --> impl[execute-phase]
    impl --> verify[expa-verify]
    verify --> review[review embedded]
    review --> fix[auto-fix]
    fix --> test[tests.md]
    test --> runTests[/expo-run-tests]
    runTests --> reviewStatus[на ревью]
    reviewStatus --> seal[/expd-status готово]
```

---

## Project context (Qdrant)

Before drafting `spec.md` for non-trivial or cross-module work:

1. Run 1–2 `expa-search` queries (conventions, similar features, prior decisions).
2. Record in `analysis.md` → **Project context sources**: query intent + top source paths only.
3. Do **not** paste full Qdrant output or wiki chunks into the package.

Example row in `analysis.md`:

| Source | Query / path | Notes |
|--------|--------------|-------|
| Qdrant | `expa-search "feature spec workflow"` | `.extra-powers/specs/README.md`, `08-02-feature-packages.md` |

### Cross-spec discovery (Qdrant не покрывает)

Qdrant индексирует discovery-whitelist (`specs/README.md`, `registry.md`, per-slug `index.md` + `context.md`) и `spec.md` / `purpose.md` / `architecture.md` фаз со статусом `готово`. Process-файлы корня, mid-flight `phases/**` и `_raw/**` (включая `SOURCES.md`) вне индекса. Для «какие спеки есть и что с чем связано» — два детерминированных канала:

| Уровень | Механизм | Кто заполняет |
|---------|----------|----------------|
| Инициатива | [specs/registry.md](../specs/registry.md) — таблица slug/статус/результат/пути (protected) | `/expd-spec-init` (строка), `/expd-status` (статус) |
| Инициатива | `context.md` § Связанные спеки | `/expd-spec-init` Step 2–3 |
| Фаза | grep/glob `.extra-powers/specs/*/phases/*/architecture.md` и `spec.md` §4 по затронутым путям (mid-flight `phases/**` не в индексе) | `/expd-plan` Step 4 |

---

## Структура пакета

Шаблон: [`.extra-powers/specs/_template/`](../specs/_template/) — **единый** layout с `phases/` (даже для одной фазы).

```text
.extra-powers/specs/
├── README.md
├── registry.md               # реестр инициатив (protected; project-строки)
├── _template/
│   ├── index.md, context.md, roadmap.md, status.md, risks.md, observations.md, cost-summary.md
│   ├── _supplements/         # канон трафаретов дополнений (все фазы)
│   └── phases/_template/     # → phases/01-<slug> при создании; без копии _supplements
└── my-feature/
    ├── index.md, context.md, roadmap.md, status.md, risks.md, observations.md, cost-summary.md   # stubs; R* / наблюдения / cost по факту
    ├── questions.md          # init, если есть open question на корне (гейт роадмапа)
    ├── user-intake.md        # опционально: agent-owned журнал направлений (создаётся при будущих строках roadmap)
    ├── _raw/                 # опционально: сырьё юзера (create-on-need; не SoT; не в Qdrant)
    └── phases/01-my-feature/
        ├── index.md, purpose.md, analysis.md
        ├── questions.md        # plan-phase, если есть open question
        ├── spec.md, status.md
        ├── architecture.md     # plan-phase, если нужно
        ├── frontend.md         # plan-phase, если UI
        ├── review.md           # expa-review
        └── _raw/               # опционально: сырьё только этой фазы (юзер)
```

Трафареты: `.extra-powers/specs/_template/_supplements/`. Новая фаза **не** получает копию папки. Старые `phases/*/_supplements/` — leftover, не SoT.

Стоимость фазы — строка в корневом `cost-summary.md` (`/expd-status` → `на тестировании` или первый `на ревью` частично / `готово` полностью).

`observations.md` — **только корень** пакета; phase-local не создавать.

### `_raw` (опциональный inbox)

Юзер может создать `_raw/` в корне инициативы и/или в корне фазы — сырой контекст (ТЗ, выгрузка, внешняя спека). **Не** seed в `_template`. **Не** SoT и **не** `_supplements` (stencils агента). Явные пути/крупную вставку текста этого invoke агент материализует в `_raw/` сам, без отдельной просьбы «импортируй» — канон `$EP_HOME/skills/expd-plan/references/raw-auto-intake.md`. <!-- raw-auto-intake-08-02 (sot) -->; ручное создание папки юзером по-прежнему работает как раньше.

Процесс (`/expd-spec-init`, `/expd-plan`): если папка есть — **list → дистиллят** в `context.md` / `analysis.md` и **точечные ссылки** в `spec.md` при нужде; полный dump сырья в канон **запрещён**. Нет папки / пусто — короткая пометка и дальше как сейчас. Конфликт raw ↔ канон: на init → корневой `questions.md` (или later plan); на plan → phase `questions.md`. Не silent override. Короткая постановка для бизнеса — каркас в `$EP_HOME/skills/expd-spec-init/references/brief-critique.md`; писать в `_raw` только по **явной** просьбе человека (не default / не opt-out). `/expd-execute` Step 1 читает только файлы `_raw/…`, которые spec §5 требует как вход.

Корневой `_raw/` исключён из Qdrant полностью (`pathContains: "/_raw/"`) — включая `SOURCES.md` и любое другое сырьё; фазовый `_raw` тоже (`/_raw/`). Дистиллят и канонические ссылки — в `context.md` (он в whitelist). Если весь `.extra-powers` вне git parent — nested git на `.extra-powers/` особенно важен для inbox `_raw` и specs (см. § «Портативность и durability»).

`user-intake.md` — agent-owned process-файл корня наравне с `observations.md`/`risks.md`, не `_raw/`: журнал направлений пользователя (исходная цель + append-log с тезисом/цитатой и тегом фазы). Его ведут `/expd-spec-init` и `/expd-plan` по канону `$EP_HOME/skills/expd-plan/references/user-intake-journal.md`. <!-- user-intake-journal-08-02 (sot) -->

### Назначение файлов

| File | Содержание |
|------|------------|
| `index.md` (корень) | Вход, ссылки, таблица «два уровня» |
| `context.md` | Результат целиком, принципы, общий out of scope, § Связанные спеки |
| `roadmap.md` | Фазы: slug + результат на строку (не задачи), gates; колонка Статус — зеркало lifecycle (`/expd-status`); колонка **Объём** — S/M/L advisory на init (не гейт, не §7) <!-- phase-size-advisory-08-02 (sot) --> |
| `status.md` (корень) | Статус инициативы; § «Сделано» — gate-строка роадмапа: `- Roadmap утверждён (proxy (не человеком)\|человеком), <YYYY-MM-DD>` (+ evidence-суффикс ` — …` обязателен у proxy); канон — `$EP_HOME/skills/expo-autopilot/references/proxy-rubric.md` <!-- gate-ledger-required (sot) --> |
| `risks.md` (корень) | Cross-phase / deferred R* — **всегда** в шаблоне; R* по факту; agent-maintained |
| `observations.md` (корень) | Находки по ходу работы — **всегда** в шаблоне; stub; agent-maintained; не risks.md |
| `cost-summary.md` (корень) | Итог: Ручная план §7 + Ручная после vs этапы факта; Δ = после − итого — **всегда** в шаблоне; stub; пишет `/expd-status` |
| `questions.md` (корень) | Open questions инициативы — **создаёт агент** на init, только если есть вопрос; гейт роадмапа при `Блокер?=да` + `Решение: pending`; нет → файла нет |
| `_raw/` (корень или фаза) | Опциональный user inbox сырья — create-on-need; не SoT; list→distill→ссылка |
| `user-intake.md` (корень) | Agent-owned журнал направлений пользователя; process-файл корня (не `_raw/`); ведут init/plan; не SoT |
| `phases/<slug>/spec.md` | Contract фазы (`Draft` / `Approved`): часть результата, как делать, проверка; §7 — оценка ручных часов |
| `phases/<slug>/status.md` | Lifecycle фазы (динамика: `в работе`, `на ревью`, `готово`); § «Сделано» — gate-строка Spec: `- Spec утверждён (proxy (не человеком)\|человеком), <YYYY-MM-DD>` (+ evidence у proxy) <!-- gate-ledger-required (sot) --> |
| `phases/<slug>/purpose.md` | Зачем фаза (ценность); пользователь сверяет цель; не дублировать §1 |
| `phases/<slug>/analysis.md` | Brownfield, Qdrant paths, **локальные** риски; § **Сверка с risks.md** (Step 4b triage); cross-phase → `risks.md` |
| `phases/<slug>/questions.md` | Open questions — **создаёт агент**, только если есть вопрос; нет → файла нет |
| `phases/<slug>/architecture.md` | Схема, дерево файлов — **создаёт агент** plan-phase |
| `phases/<slug>/frontend.md` | UI-контракт фазы: flow, компоновка, § UX decisions, states, microcopy — **создаёт агент** plan-phase; см. [08-04](08-04-ui-ux-enhancements.md) |
| `phases/<slug>/review.md` | Отчёт review — **создаёт агент** expa-review |
| `_template/_supplements/` | Канон трафаретов дополнений — **только агент**; в фазу не копировать |

**Контракт vs динамика.** <!-- контракт vs динамика --> `spec.md` — gate контракта (`Draft` / `Approved`). Динамика фазы живёт в `status.md`; spec не источник lifecycle. Зеркала roadmap / корень / реестр пишет только `/expd-status`. «Текущий фокус» — зеркало, не выбор фазы. **Формат «Текущий фокус»:** machine-only `` `slug` (status) `` — см. `$EP_HOME/scripts/project-state/README.md` § Sync phase start; не prose «— фокус —». Missing/malformed секция чинится **upsert** на sync (как «Следующий шаг»); не hand-edit зеркал и не откладывать format-fix «на отдельную задачу».

**Экземпляр несёт факты, не инструкцию процесса.** <!-- экземпляр несёт факты, не инструкцию процесса --> В пакете — результат, границы, задачи этой фазы. Как писать и стиль — здесь и в скиллах; `_template` даёт каркас и ссылку на канон, не простыню.

### Два уровня

**Корень и фазу не смешивать.** Полное описание — здесь; в skills и шаблонах — кратко со ссылкой сюда.

**Корень** (`context.md`, `roadmap.md`, `risks.md`, `observations.md`, `cost-summary.md`):

- Зачем и **результат целиком**
- Общие ограничения (стек, безопасность — на всю инициативу)
- Общий out of scope
- Строка фазы в roadmap: «На выходе: …» (1–2 предложения) + колонка **Объём** `S`/`M`/`L` (advisory на init)
- `risks.md` / `observations.md` / `cost-summary.md` — agent-maintained stubs (динамика; не смешивать со стабильным `context.md`)
- **Чекбоксы `context.md` § «Результат целиком»** — ручные (человек / явная правка при init или приёмке инициативы); `expd-status` и execute **не** зеркалят их при закрытии фазы. Acceptance и process-audit **не** читают незакрытый `[ ]` как дефект процесса, если соответствующая строка roadmap и phase `status.md` уже закрывают результат. <!-- context-checkbox-ownership (sot) -->
- **Не пишем:** задачи, пути файлов, как делать, проверку, решения

**Фаза** (`phases/<slug>/`):

| Файл | Содержание |
|------|------------|
| `purpose.md` | Зачем фаза: проблема, ценность (не задачи); проверка цели пользователем |
| `spec.md` §1 | **Проверяемый результат** этой фазы — часть общего |
| `spec.md` §2 | Область только этой фазы |
| `spec.md` §3 | Ограничения **этой фазы** (общие — в корне) |
| `spec.md` §4–6 | Решения, задачи, проверка |
| `spec.md` §7 | Оценка ручных часов до кода (число) — колонка «Ручная план §7»; «Ручная после» пишет sync |

**purpose.md и §1:** `purpose.md` — зачем; §1 — что готово и как проверить. Не копировать один список в оба файла.

**Light (одна фаза):** корень короткий; детали — в `spec.md` фазы. `risks.md` / `observations.md` / `cost-summary.md` в корне — stubs (пустые — норма).

### Два уровня рисков

| Уровень | Файл | Когда |
|---------|------|-------|
| Локальный | `phases/*/analysis.md` § Риски | plan-time, одна фаза |
| Cross-phase | `risks.md` R* | deferred debt, follow-up в package, accepted compromise |
| Post-impl (сейчас) | `review.md` | diff findings |
| Post-impl (потом) | promote → `risks.md` | execute Step 5b |

Канон маршрутизации: `$EP_HOME/skills/expd-plan/references/risks-lifecycle.md`.

**Не путать с `observations.md`:** `risks.md` — отложенный долг с lifecycle (open → mitigated → closed); `observations.md` — короткие находки/конвенции без lifecycle, просто контекст для следующей фазы (execute Step 1 читает / Step 7b пишет по умолчанию; plan-phase Step 3 читает; **исключение:** init/plan могут append только строки `- [общий]: discuss — …` после opt-in discuss — SoT `expd-plan/references/discuss-challenge.md`). Только **корень** пакета — phase-local `observations.md` не создавать. Сюда же — короткая ментальная модель или граница упрощения из `architecture.md`, если она пригодится следующей фазе (не только грабли API); без lifecycle, как и остальные находки.

**Не путать с `cost-summary.md`:** отчёт Ручная план (§7) + Ручная после (агент по факту объёма, once на post-impl sync) vs этапы факта: До ревью = `finished_at − started_at`; **свидетели на seal:** «Ревью человеком» = `0` без hit дневного журнала по фазе в окне `review_started_at`…`ready_at`, иначе клип раб.дня; **seal-wait ≠ приёмка:** нет live `test-session.md` (≥1 Verdict PASS/FAIL; stub не считается; `_supplements/` не считается) → Приёмка = 0, Итого = До ревью; live∧¬journal → Приёмка только до `review_started_at`; live∧journal → клип окон + Итого = клип(`started`…`ready`); **Δ = после − итого**. Справочная колонка «Агент, ч (активное окно)» считается по lease (`lease_elapsed`): pause/user-wait исключён, поэтому это не календарное время и в Δ не входит. Положительная длительность, которая после округления до 0.1 ч даёт `0`, пишется как **`0.1`** (минимум кванта — не `0` и не `н/д`, чтобы Δ сохраняла базу); измеренный ноль длительности остаётся `0`; исключение seal-wait — литерал Приёмка `0`. Пишет `/expd-status` через `sync-phase-finish` (частично при `на тестировании` или первом `на ревью` — план + после + активное окно агента + До ревью; полностью при `готово` — `ready_at` + ревью человеком + Приёмка/Итого/Δ, машинно, не руками). Не lifecycle и не risks. Per-phase cost-файл не создавать.

```mermaid
flowchart LR
    plan["plan-phase"] --> readR["read risks.md"]
    readR --> triage["Step 4b triage"]
    triage --> mitigate["Mitigate → spec §5"]
    triage --> account["Account → spec §3"]
    triage --> defer["Defer → risks.md R*"]
    exec["execute"] --> mitigatedR["Mitigate R* → mitigated"]
    mitigatedR --> closedR["closed: auto-only §6 immediately, else expd-status Step 0.6 on → готово"]
    execReview["execute Step 5b"] --> promote["promote deferred"]
```

| Skill | Риски |
|-------|-------|
| `/expd-spec-init` | `risks.md` / `observations.md` / `cost-summary.md` stubs из template; R* если promotion criteria |
| `/expd-plan` | read + **Step 4b triage** + route + promote new cross-phase |
| `/expd-execute` | Step 1 triage ↔ spec; Step 5b promote + Mitigate → `mitigated`; `closed` только auto-only §6 или после `/expo-run-tests` |
| `/expd-status` | ссылка на R* в status; mirror Status в `roadmap.md` — **не** edit `risks.md` содержание; **исключение** Step 0.6 — механический `mitigated`→`closed` для phase-candidate R* при user seal → `готово` |

### Стиль spec (фазы)

**Фазу читает пользователь** — пишем **по-русски, просто** (machine rule `$EP_HOME/rules/communication.mdc`). Главный файл — `spec.md` (его утверждают перед кодом).

| Делай | Не делай |
|-------|----------|
| «На выходе: …», «Проверка: …» | длинные абзацы, «vision», канцелярит |
| одна мысль — один пункт | дубль одного списка в purpose и §1 |
| пути и команды как в коде | In scope, Task 1, depends on в тексте |
| русский, `communication.mdc` | слоган «коротко» как единственный критерий |

**English OK:** `Draft` / `Approved`, пути, команды, идентификаторы.

`purpose.md`, `tests.md` — тот же тон и канон. **`tests.md`:** содержание + `TC-NN`; блоки **Агент:** / **Пользователь:** + `Режим`; прогон — `/expo-run-tests`; typecheck/unit/verify — в `review.md`. Приложение / dev server / Docker-стенд проекта запускает пользователь в своём терминале; агент после подтверждения проверяет readiness и выполняет конечные команды. `test-session.md` — журнал run-tests.

### Задачи про тесты (§5)

§5 описывает **deliverables** (фичи, файлы, поведение), не «unit-тест на каждый пункт».

| Пиши в §5 | Не пиши в §5 |
|-----------|--------------|
| encryption, mapping с edge cases, orchestration | thin Yup (`min`, `oneOf`), obvious CRUD, trivial DELETE |
| «unit: crypto roundtrip + resolveModel edge cases» | «validators tests» как обязательство по умолчанию |

Unit-тесты в §5 — только для **неочевидной** логики. Политика проекта: AGENTS.md + project testing rule / knowledge pack `typescript-node` (если есть). §6 — конкретный test run только когда он **acceptance** (команда или явный критерий).

**Falsifier §6:** проверка обязана падать на состоянии «до»; «файл существует» alone и рыхлый `rg` по файлу — не приёмка. Канон: `$EP_HOME/skills/expd-plan/references/falsifier-canon.md`.

Review (`expa-review`) различает «deliverable missing» и «test coverage gap» — см. skill § Test coverage.

### Слои качества проверки

Acceptance-ревью закрывает §1/§5/§6, но не ловит весь класс пропусков. Harness держит **разные стойки**, не второе одинаковое ревью:

| Слой | Когда | SoT / вход |
|------|-------|------------|
| Static audit | после правок корпуса (rules/skills/wiki/…) | `node "$EP_HOME/scripts/audit/run.mjs" --root <project>` — links, dangling, ingest, overlay · `$EP_HOME/scripts/audit/README.md` |
| Falsifier §6 | plan + verify | `$EP_HOME/skills/expd-plan/references/falsifier-canon.md` |
| Архетипы A1–A4 | review по типу diff | `$EP_HOME/skills/expa-review/references/review-archetypes.md` |
| Adversarial | execute **всегда**, max 1 isolated-проход; нет `Adversarial: ran` → не `на ревью` | `$EP_HOME/skills/expa-review/references/adversarial-pass.md` |
| Handoff hygiene | execute Step 8 (advisory, не гейт, не в `run.mjs`) | `$EP_HOME/scripts/audit/handoff-hygiene.mjs` · `$EP_HOME/scripts/audit/README.md` |
| Escape journal | класс пропуска → системный фикс; мёртвые пункты снимают | `$EP_HOME/skills/expa-review/references/escape-journal.md` |

Разбор того, *как* агент шёл по SDD — не этот столбец и не файл спеки (`review.md` / `observations.md` / `cost-summary.md` не подменяют). Канон: [08-05-process-audit.md](08-05-process-audit.md).

Новых skills/slash нет: всё внутри `audit` / `expa-review` / plan / execute / verify. Audit CLI: `$EP_HOME/scripts/audit/README.md`. User-рецепты: [COOKBOOK](../README.md).

### Дополнения фазы (agent-only)

Пользователь **не** переименовывает файлы. Агент решает и создаёт:

| Skill | Создаёт | Когда |
|-------|---------|-------|
| `/expd-plan` | `architecture.md`, `frontend.md` | cross-module / API / UI — см. skill Step 5b; UI gate — [08-04](08-04-ui-ux-enhancements.md) |
| `/expd-plan`, `/expd-execute` | `risks.md` (корень) | cross-phase R* — см. `$EP_HOME/skills/expd-plan/references/risks-lifecycle.md` |
| `expa-review` | `review.md` | после review; шаблон `_template/_supplements/review.md` |
| `expa-write-tests` | `tests.md` | manual/hybrid QA plan (не auto/review) |
| `/expd-status` | строка в `cost-summary.md` | → `на тестировании` или первый `на ревью` (Ручная план + после + До ревью); → `готово` (`ready_at` + Ревью человеком + Приёмка/Итого/Δ = после − итого) — пишет CLI; после seal → `sync-cost-rollup.mjs` (`## Итог` + `cost-rollup.md`) |
| `/expo-run-tests` | `test-session.md` + обновление `tests.md` | парный прогон кейсов |

**Execute / review / test** читают дополнения **если файл существует**. Шаблоны — `.extra-powers/specs/_template/_supplements/` (не копия в фазе).

### Профили (глубина)

| Profile | Fill | When |
|---------|------|------|
| **Light** | короткий context + phase spec/status | 4–8 hours (+ stubs risks/observations/cost-summary) |
| **Standard** | полный корень + полная фаза | default |
| **Full** | + `architecture.md` / `frontend.md` когда триггеры plan-phase | Cross-module, UI |

---

## Внешние практики (thin OSS refs)

<!-- oss-practices-thin (sot) -->

| Практика | Где применена в harness | Ссылка |
|----------|-------------------------|--------|
| [GitHub Spec-Kit](https://github.com/github/spec-kit) | SDD spec packages, phased delivery | spec workflow |
| GSD-style phased delivery | Roadmap + one phase per invoke | initiative `autopilot-gate-sensors` (meta SoT; не в app overlay) |
| Agent reliability / gate discipline | Snapshot SoT, proxy content-gates | initiative `autopilot-gate-sensors` (meta SoT; не в app overlay) |

Агент **не** создаёт `_raw/references.md`; только wiki + inline в фазовых `analysis.md`.

---

## Skills и agents

Реестр: `$EP_HOME/skills/README.md`.

### Skills

**Кто:** **Пользователь** = только `/skill` · **Агент** = сам по description · **Оба** = и то и другое.

| Invoke | Skill | Кто | Роль |
|--------|-------|-----|------|
| `/expd-spec-init` | expd-spec-init | Пользователь | Инициатива: context, roadmap, фазы поверхностно |
| `/expd-plan` | expd-plan | Пользователь | Одна фаза: discovery + draft spec.md + Step 5c plan review (content-триггер / нетривиальная фаза) |
| `/expd-execute` | expd-execute | Пользователь | Реализация + pipeline (verify, review, auto-fix, tests.md) |
| `expa-review` | expa-review | Агент | Review diff; phase mode + spec compliance (no user slash) |
| `expa-write-tests` | expa-write-tests | Агент | План tests.md (manual/hybrid; no user slash) |
| `/expo-run-tests` | expo-run-tests | Пользователь | Парный прогон tests.md (phase или file) |
| `/expd-status` | expd-status | Пользователь | Lifecycle scribe: `status.md` + mirror Status в root `roadmap.md` / registry; seals — user slash |
| `/expa-verify` | expa-verify | Агент | Verification ladder + spec §6 |
| `/expo-debug` | expo-debug | Оба | Systematic debug → агент сам `/expa-verify` |
| `/expo-init` | expo-init | Пользователь | Rules + AGENTS + first Qdrant; fork/update by context |
| `/expd-qdrant` | expd-qdrant | Пользователь | Index project docs to Qdrant |
| `expa-search` | expa-search | Агент | Search project docs in Qdrant (no user slash) |

Review: `expa-review`. Debug: `/expo-debug` → `/expa-verify`. Initiative: `/expd-spec-init`. Phase: `/expd-plan`.

### Structured handoff

Обязателен для sync и workflow. Сначала короткая проза, затем факты:

- Артефакты, подтверждение, отклонения, риски/gaps, следующий шаг (slash + целевой статус)
- Не один pipe-телеграф без смысла — канон Structured handoff в machine skills README (`$EP_HOME/skills/README.md`)
### Lifecycle statuses (`status.md`)

**Фаза:** `в плане` → `планирование` → `к реализации` → `в работе` → `на тестировании` (если есть `tests.md`) / `на ревью` → `готово`

**Инициатива (корень):** `в плане` → `в работе` → `готово`

**Seals (только user `/expd-status`):** `на ревью`→`готово` (+ cascade initiative `готово`, если незакрытых фаз не осталось).

**Auto (procedure внутри plan/init/execute/run-tests skills):** конец init (roadmap approved) → initiative `в работе`; конец plan → `планирование`; после Spec Approved → `к реализации`; execute start → `в работе`; конец execute → `на тестировании` (есть `tests.md`) или `на ревью` (нет `tests.md` **и** в `review.md` есть `Adversarial: ran`); `/expo-run-tests` N/N → `на ревью`; **leftover-гейт:** открытый Warning/Critical без `→ risks.md R*` (включая Deferred) → не `на тестировании` / `на ревью`; новая фаза при initiative `готово` → initiative `в работе`. **Никогда** auto → `готово` без user seal фазы. Нет `Adversarial: ran` → не ставить `на ревью`.
<!-- leftover-gate-in-lifecycle-wiki (sot) -->
<!-- one-human-seal (sot) -->

### Reopen инициативы vs закрытая фаза <!-- reopen-initiative-not-closed-phase (sot) -->

| Ситуация | Кто | Действие |
|----------|-----|----------|
| Initiative `готово`, нужна ещё фаза | Agent (plan/init) | Строка в roadmap → initiative `в работе`; closed spec прошлых фаз не переписывать |
| Phase lifecycle `готово`, нужна доработка | **User only** | `/expd-status` → `к реализации` или `в работе` с основанием; агент plan/execute **STOP** без явного reopen |
| Leftover / «поправить spec» | — | Новая фаза, не reopen closed phase |

Также: `заблокировано`, `заморожено`, `требуется redesign`

**Фаза снята с плана:** убрать строку slug из `roadmap.md` и root `status.md` phase table; след в `observations.md` (папку фазы можно оставить). Не invent новых статусов и не маскировать отмену через `готово`. <!-- cancelled-phase-remove-from-roadmap (sot) -->

### Нумерация фаз <!-- phase-id-integer-append (sot) -->

Колонка «Фаза» в `roadmap.md` — **целое** (`01`, `02`, `04`): стабильный id, не глава и не дробь (`01.1`, `01.4`).

- Порядок исполнения — порядок **строк** в таблице, не сортировка номеров.
- Доработка после закрытой фазы — следующая свободная целая; уже заведённые slug (`02-…`, `03-…`) не переименовывать.
- Если работу нужно сделать **до** уже нарисованных поздних фаз — вставить **строку** выше них; номер всё равно следующий свободный (`04` между `01` и `02` — нормально).
- Связь с прошлой фазой («дырка фазы 1») — в slug и «Содержание», не в `01.1`.
- Snapshot автопилота: нецелое id → `BLOCKED`, не тихий skip.

---

## Operational flows

### Flow A — по шагам (harness)

```text
1. /expd-spec-init → roadmap approved → agent auto sync → initiative в работе
   (опционально: юзер кладёт сырьё в <slug>/_raw/ или phases/<phase>/_raw/ — § `_raw`)
2. /expd-plan @…/specs/my-feature/ → draft → Step 5c review pass → spec approved (§7 число)
   → auto → планирование; после Approved → auto → к реализации
3. /expd-execute @…/phases/01-*/
   → auto → в работе; verify → review → auto-fix → tests.md?
   → auto → на тестировании (есть tests.md) или на ревью (нет tests.md и Adversarial: ran); leftover Warning+ без R* → остаёмся в работе; partial cost-summary
4. если есть tests.md: /expo-run-tests @…/phases/01-*/ → auto на ревью
5. user /expd-status → готово (full cost-summary; если последняя фаза — cascade initiative → готово в том же sync)
```

### Flow B — следующая фаза

```text
/expd-plan @…/specs/my-feature/phases/02-…/
→ approve → auto к реализации → execute → run-tests → auto на ревью → /expd-status → готово
```

### Flow C — баг без новой фазы

```text
/expo-debug → агент сам /expa-verify
```

Новое или изменённое поведение — всегда Flow A/B (`/expd-*`), не отдельный mid-skill и не IDE Plan Mode. Рецепты: [README.md](../README.md).

---

## Слои harness (итог)

| Layer | Tool |
|-------|------|
| Constitution | rules + AGENTS.md |
| **Feature contract** | **.extra-powers/specs/\<slug\>/phases/\<phase\>/spec.md** |
| **Process (user)** | **Harness skills** — см. [README.md](../README.md) |
| Tactical plan | `.cursor/plans/` (inside execute-phase) |
| Required stack | Context7 + Qdrant — [05-03](05-03-required-stack.md) |
| Enforcement | hooks |

Setup: [05-03-required-stack.md](05-03-required-stack.md)

---

## Drift rule

Implementation diverges от spec → **обновите spec.md first**, потом код.

Implementers **не** редактируют lifecycle (`status.md`, колонка Статус в `roadmap.md`) — только user slash **`/expd-status`** (auto transitions выполняют sibling skills как procedure, не seals).

---

## Что НЕ переносим из ZooCode

| ZooCode | Почему | Cursor replacement |
|---------|--------|---------------------|
| `.roomodes` fileRegex | No native tool ACL | rules + agents + hooks (soft) |
| Orchestrator без tools | Main agent always has tools | expd-execute skill chain |
| 10 modes | Overlap harness skills | Harness skills only (no default agents) |
| `.roo/docs/roadmap/DD-MM/HH-MM` | Awkward in git | `.extra-powers/specs/<slug>/` |

---

## Свой формат

Разрешён, если в `AGENTS.md` указан путь и сохранены:

- Scope boundaries
- Decisions / tasks
- Executable verification
- Status lifecycle

Attach `@.extra-powers/specs/<slug>/phases/<phase>/` in chat — harness skills read the package; plugin does not parse structure.

---

## FAQ

**Single file vs package?**  
Default — multi-phase package. Light profile = короткий `context.md` + `phases/01-*/spec.md` + status + stubs `risks.md` / `observations.md` / `cost-summary.md`.

**Нужен ли package для фич > 1 day?**  
Recommended — contract отделён от чата; process через harness skills.

**Удалён SPEC.md.template?**  
Да — используйте `.extra-powers/specs/_template/`.

**Нужен ли CLI/CI schema-check §1–§7?**  
Нет (решение 2026-08). Soft gates plan/execute достаточны. Не предлагать без триггера — [specs/README.md § Non-goals](../specs/README.md#non-goals-осознанно).

---

## Чеклист

- [ ] `.extra-powers/specs/_template/` в проекте
- [ ] AGENTS.md секция Feature spec packages
- [ ] Первый пакет создан и phase `spec.md` approved
- [ ] Реестр инициатив в `specs/registry.md` содержит строку для пакета (после `/expd-spec-init`)
- [ ] expa-verify перед status `готово`
- [ ] UI-фаза (Full): `frontend.md` прошёл Tier 1 gate — [08-04](08-04-ui-ux-enhancements.md)
- [ ] UI-фаза: § UX decisions — заполнен или «не применимо» ([08-04](08-04-ui-ux-enhancements.md))
- [ ] Harness process skills понятны команде ([COOKBOOK](../README.md))
- [ ] plan/execute: при open R* — Step 4b triage + `analysis.md` § **Сверка с risks.md**; execute Step 1 сверка triage ↔ spec
- [ ] Mitigate R*: агент не ставит `closed` до full acceptance; manual/UI → `mitigated` до `/expo-run-tests`; закрытие — механически в `/expd-status` Step 0.6 при user seal → `готово`

---

**Назад:** [08-01 · Spec-driven](08-01-spec-driven-dev.md) · **Далее:** [08-04 · UI/UX](08-04-ui-ux-enhancements.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
