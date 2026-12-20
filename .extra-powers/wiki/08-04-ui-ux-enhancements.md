# 08. UI/UX enhancements

**Цель:** как harness повышает качество UI/UX **в любом проекте** — с design system или без.

**Предыдущий:** [08-02-feature-packages.md](08-02-feature-packages.md) · **Следующий:** [08-05-process-audit.md](08-05-process-audit.md)

**Портативность:** универсально — не привязано к Tailwind, shadcn, Figma.

---

## Три слоя

| Слой | Артефакт | Когда |
|------|----------|-------|
| **Контракт** | `frontend.md` в фазе | `/expd-plan`, до кода |
| **Ограничения** | knowledge pack `frontend-web` (opt-in) + process ref | execute; pack rule если установлен |
| **Аудит** | `expa-review` + `tests.md` | после execute |

```mermaid
flowchart LR
    plan[plan-phase] --> contract[frontend.md]
    contract --> exec[execute-phase]
    rule[frontend-web pack] --> exec
    exec --> review[expa-review]
    review --> manual[tests.md]
```

Agent-only reference: `$EP_HOME/skills/expd-plan/references/frontend-ux.md`

---

## Четыре уровня (floor → deviation)

```mermaid
flowchart TB
  floor["Floor: frontend-web pack / process ref"]
  baseline["Baseline: DESIGN.md / project DS"]
  contract["Contract: frontend.md"]
  deviation["Deviation: UX decisions"]
  floor --> contract
  baseline --> contract
  contract --> deviation
```

| Уровень | Источник | Жёсткость |
|---------|----------|-----------|
| **Floor** | pack `frontend-web` + process `frontend-ux.md` | states, destructive, forms, one primary — не отклоняется |
| **Baseline** | `DESIGN.md`, kit, canonical | default для UI-фаз |
| **Contract** | `frontend.md` | решения фазы до кода |
| **Deviation** | § UX decisions | лучше baseline — допустимо, если задокументировано |

---

## `frontend.md` — UI-контракт фазы

Шаблон: [`specs/_template/_supplements/frontend.md`](../specs/_template/_supplements/frontend.md)

Не инвентарь экранов, а **решения до кода**:

- **Сценарии** — цель (зачем экран/флоу существует) + тон, до layout-решений
- **Design source** — `project` (paths к DS/kit/canonical) или `generic`
- **User flow** — happy + error paths
- **Компоновка** — primary action, pattern (page/modal/drawer/inline)
- **Layout sketch** — ASCII wireframe
- **UX decisions** — отклонения от baseline (или «не применимо»)
- **States matrix** — loading/empty/error/success × экран
- **Microcopy** — конкретные тексты

**Gate:** spec не Approved, пока не заполнены Tier 1 секции. См. skill `/expd-plan` Step 5b–6.

### Tier 1 — Plan approval (до «spec approved»)

Design source, User flow, Компоновка, Layout sketch, States matrix, Information hierarchy, Microcopy minimum (primary CTA + ошибки).

### Tier 2 — Execute preflight (перед UI-кодом)

§ Interaction rules — по триггерам (destructive, async/forms, long form/mobile) или «не применимо». См. `$EP_HOME/skills/expd-plan/references/frontend-ux.md`, § F2.

### Failure-first (до States matrix)

Для деструктив/форм/async — 3–5 способов поломки экрана до States matrix. Canon: `$EP_HOME/skills/expd-plan/references/frontend-ux.md`, § C2.

---

## Design discovery в проекте

Plan-phase Step 4 + execute перед UI:

1. `expa-search` — design system, components, theme
2. Explore — `DESIGN.md`, UI README, canonical screens
3. Запись в `frontend.md` § Design source

| В проекте | Harness |
|-----------|---------|
| Есть DS / kit | Reuse paths, не invent primitives |
| Есть компоненты, нет docs | 1–2 canonical screen paths |
| Ничего | `generic` + default patterns (ref § D) |

Проект может принести свой артефакт: `DESIGN.md` ([Google spec](https://github.com/google-labs-code/design.md)), subsection в AGENTS.md, `docs/design-system.md` — проиндексировать через `/expd-qdrant`.

**Greenfield bootstrap:** copy [`specs/_template/DESIGN.md.stub`](../specs/_template/DESIGN.md.stub) → project root; optional verify: `npx -p @google/design.md designmd lint DESIGN.md` (Windows: use `designmd` alias per Google README).

---

## Knowledge pack `frontend-web`

Opt-in project rule (не machine). Короткие constraints: states, forms, primary/destructive, reuse kit. **Deviation:** allowed if logged in `frontend.md` § UX decisions and floor intact.

Process floor без пака: `$EP_HOME/skills/expd-plan/references/frontend-ux.md`. Не дублирует нейтральный overlay `code-style.mdc` / AGENTS.md.

---

## Review и manual QA

**Compliance:** сценарии из `frontend.md` реализованы.

**UX quality** (Warning): primary placement, states matrix, microcopy, pattern, design source, § UX decisions — см. `review.md` § UX quality, ref § G.

**WIG audit** (embedded): при UI diff — Vercel Web Interface Guidelines via fetch `command.md`; ref § J. Findings в `review.md` § UX quality → `### WIG audit`.

**tests.md:** кейсы из states matrix + layout/mobile — `expa-write-tests`; прогон — `/expo-run-tests`. Если нужен live UI, пользователь запускает приложение в своём терминале по команде из Подготовки; агент не держит скрытый dev server.

---

## UI pipeline (fixed)

Единый путь — без UI MCP. Required stack: [05-03-required-stack.md](05-03-required-stack.md).

| Step | Mechanism |
|------|-----------|
| Plan | `frontend.md` Tier 1 (ASCII на экраны + `preview/` ключевого) + § UX decisions + High-fidelity (`frontend-ux.md` § E–F) |
| Baseline | § Design source: kit paths / `DESIGN.md` / `generic` |
| Execute | pack `frontend-web` (если установлен) + Tier 2 / `preview/` ключевого + kit map (`expa-ui-preview` if missing) |
| Review | § G + embedded Vercel WIG (fetch URL, not MCP) |
| Visual polish (opt.) | статус `на полировке` — `/expo-ui-polish` при эталоне **до** run-tests **или** до seal, если `tests.md` пропущен (не TC); enter сбрасывает PASS тестов / adversarial |
| Manual QA | `tests.md` — `/expo-run-tests` (после полировки и повторного agent review, если она была) |

Figma — только URL/text в § Design source, без Figma MCP.

---

## Visual companion

UI-фазы в `/expd-plan`: brainstorming + **ASCII на каждый экран** в `frontend.md` + **runnable монохромный HTML/CSS** ключевого экрана в `phases/<phase>/preview/` (agent-only `expa-ui-preview`) → не orphan в чате. Доп. HTML-экраны — только по escalate (frontend-ux § E). Намеренно без цвета и без попытки визуально повторить kit (шаблон — `expa-ui-preview/references/wireframe.css`); как экран выглядит на самом деле — Figma-экспорт в `_raw`, не preview. Дисциплина встроена в `expd-plan` / `expd-execute` — preflight [05-03](05-03-required-stack.md). <!-- ui-preview-ascii-first (sot) -->

**Lifecycle:** после framework-кода `preview/` — эталон/архив для сравнения, не product SoT. Продуктовые споры — `_raw` → `context.md` → proposal (`frontend.md`). <!-- ui-preview-lifecycle (sot) -->

---

## UI polish session (после кода, до приёмки)

Парная сессия fidelity макет↔факт **после** реализации и **до** `/expo-run-tests` (или до seal, если `tests.md` нет): user-facing `/expo-ui-polish @…/phases/<phase>/`. Протокол: Prep «где смотреть» → нумерованный инвентарь **без правок кода** → приоритет человека → правки пачками → human seal. Журнал: `polish-session.md` у фазы.

`tests.md` часто пишут в execute по **текущим** реалиям экрана; после полировки вид может измениться — перед прогоном сверить или обновить кейсы (особенно UI/layout), иначе приёмка ловит устаревшие ожидания.

| | Preview (`expa-ui-preview`) | Polish (`/expo-ui-polish`) | Run-tests |
|--|----------------------------|----------------------------|-----------|
| Когда | до framework-кода | после UI-кода, есть эталон; **до** сценариев приёмки | сценарий / приёмка поведения (лучше после polish) |
| Кто вызывает | agent-only | человек (slash) | человек |
| Seal | plan/spec gates | seal сессии полировки | PASS TC / UI-acceptance |

Не смешивать seal полировки с PASS в `tests.md`. Автопилот **не** автозапускает полировку; handoff execute при эталоне отдаёт **одну** строку `/expo-ui-polish` и перед run-tests, и когда `tests.md` честно пропущен (фаза уже «на ревью») — не dual с seal в том же сообщении. До инвентаря сессия даёт Prep-карту «где смотреть» (стенд/URL/эталон) + WAIT. <!-- ui-polish-session-wire (sot) -->
<!-- ui-polish-before-run-tests (sot) -->
<!-- ui-polish-offer-template-c (sot) -->
<!-- ui-polish-prep-handoff (sot) -->

---

**Назад:** [08-02 · Feature packages](08-02-feature-packages.md) · **Далее:** [08-05 · Аудит прогона](08-05-process-audit.md) · [Оглавление](README.md)

*Актуализация: сентябрь 2026*
