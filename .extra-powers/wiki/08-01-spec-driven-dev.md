# 08. Spec-Driven Development

**Цель:** понять spec-driven подход и связь с **feature spec packages** — default в harness.

**Предыдущий:** [07-01-prompt-patterns.md](07-01-prompt-patterns.md) · **Следующий:** [08-02-feature-packages.md](08-02-feature-packages.md)

**Портативность:** универсально

---

## Проблема: context blindness

Агент генерирует план, который **internally coherent**, но incompatible с реальным repo:

- Ссылается на несуществующие API
- Предлагает paths которых нет
- Нарушает local conventions

**Spec-driven dev** решает это: structured artifacts как persistent memory между sessions.

---

## Default: spec package (не один файл)

This repo uses **multi-file packages** в `.extra-powers/specs/<slug>/`:

| Level | Files |
|-------|-------|
| Инициатива | `index.md`, `context.md`, `roadmap.md`, `status.md`, `risks.md`, `observations.md`, `cost-summary.md` — результат целиком и границы; опционально `_raw/` (сырьё юзера) |
| Фаза | `phases/<slug>/spec.md` (+ purpose, analysis, questions, status) — часть результата, как делать, проверка; опционально phase `_raw/` |

Подробнее: [08-02-feature-packages.md](08-02-feature-packages.md) — «Два уровня»; доп. контекст — [§ `_raw`](08-02-feature-packages.md). В roadmap — только результат на строку, без задач.

Шаблон: [.extra-powers/specs/_template/](../specs/_template/) — единый layout с `phases/` (даже для одной фазы).

**Полный гайд:** [08-02-feature-packages.md](08-02-feature-packages.md)

**Light profile:** короткий `context.md` + `phases/01-*/spec.md` + status (+ stubs `risks.md` / `observations.md` / `cost-summary.md`).

**Стиль:** фазу читает пользователь — русский, просто (`communication.mdc`); см. [08-02](08-02-feature-packages.md) — «Стиль spec (фазы)».

---

## spec.md — шесть элементов

| # | Элемент | Содержание | Где |
|---|---------|------------|-----|
| 1 | **Результаты** | Что получит пользователь (не «как») | Фаза §1; целиком — `context.md` |
| 2 | **Область** | В scope / out of scope | Фаза §2 |
| 3 | **Ограничения** | Стек, безопасность, perf | Общие — корень; фазы — §3 |
| 4 | **Решения** | Выбор и обоснование | Фаза §4 (не корень) |
| 5 | **Задачи** | Атомарные шаги | Фаза §5 (не roadmap) |
| 6 | **Проверка** | Как понять, что готово | Фаза §6 (не корень) |

---

## Workflow

```mermaid
flowchart LR
    init[/expd-spec-init] --> roadmapGate[Roadmap approved]
    roadmapGate --> plan[/expd-plan]
    plan --> specGate[Spec approved]
    specGate --> execute[/expd-execute]
    execute --> runTests[/expo-run-tests]
    runTests --> seal[/expd-status]
```

**Правило:** когда implementation diverges от spec — **обновите spec first**, потом код.

**Качество проверки (не lifecycle):** после execute — слои (audit / falsifier §6 / архетипы / adversarial always / handoff hygiene / escape journal). Кратко: [08-02 § Слои качества проверки](08-02-feature-packages.md#слои-качества-проверки).

---

## Spec package как knowledge graph (в markdown)

Спек-пакеты — это наш **граф знаний в markdown**, не «куча доков»:

| Слой | У нас | Форма |
|---|---|---|
| Entities + relations | `initiative → phases → spec/risks/observations/review/tests`; рёбра — явные ссылки (`R-03 → spec.md §5.4`, `context.md § Связанные спеки`, `roadmap.md` зависимости фаз) | Markdown-файлы |
| Онтология (schema) | `.extra-powers/specs/_template/` + каноны форматов (`tests-format.md`, `risks-lifecycle.md`) | Шаблоны и каноны |
| Semantic recall | Qdrant (CLI) — fuzzy-поиск над корпусом доков | Векторная БД поверх |

Агент **читает и интерпретирует** (grep/read/reason), не запрашивает граф. Для нашего масштаба (десяток файлов на фазу) это дешевле и достаточно, чем формальный graph DB. Обмен сознательный: markdown git-diffable, читается человеком без инструментов.

**Триггер вернуться к разговору о формальном графе:** cross-initiative dependency queries стали рутиной («какие фазы каких инициатив трогают модуль X, что сломается при смене контракта Y»), и grep по `architecture.md`/`spec.md` §4 перестал справляться. До тех пор — markdown-граф + Qdrant.

---

## Связь с другими артефактами

| Artifact | Role |
|----------|------|
| `AGENTS.md` | How to work in repo (build, conventions) |
| `.extra-powers/specs/<slug>/` | What to build for this feature |
| `.cursor/plans/` | Tactical implementation plan |

---

## Когда создавать spec package

| Task size | Approach |
|-----------|----------|
| Баг / падение | `/expo-debug` → `/expa-verify` |
| Любая фича / изменение поведения | Spec package + `/expd-*` ([COOKBOOK](../README.md#сделать-фичу)) |
| Multi-week / multi-phase | Одна инициатива `<slug>/`, новые фазы — следующая свободная целая (`02-...`, не `01.1`) + phase skill chain ([08-02 § Нумерация фаз](08-02-feature-packages.md)) |

Отдельного «без spec» маршрута harness не предлагает: user workflow = `/expo-*` / `/expd-*`.

---

## Context engineering checklist

Before starting feature:

- [ ] Spec package создан или обновлён (`phases/<phase>/spec.md` — 6 elements)
- [ ] AGENTS.md current (build commands work)
- [ ] Agent probed repo (existing patterns, APIs)
- [ ] Verification criteria executable (tests, lint)

---

## Spec Kit / research

Academic framing: [Spec Kit Agents paper](https://arxiv.org/pdf/2604.05278) — discovery hooks + validation hooks as explicit workflow operations.

---

**Назад:** [07-01 · Prompt Patterns](07-01-prompt-patterns.md) · **Далее:** [08-02 · Feature packages](08-02-feature-packages.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
