# Frontend

**Spec:** [../spec.md](../spec.md)

UI-контракт фазы. Подробнее: [08-04-ui-ux-enhancements.md](../../../wiki/08-04-ui-ux-enhancements.md) · reference: plan-phase `references/frontend-ux.md`.

## Design source

<!-- Tier 1 gate -->

<!-- project | generic -->

| Режим | Пути / правило |
|-------|----------------|
| `project` / `generic` | … |

**Canonical screens** (если есть): `…` — новый UI как вариация, не invent.

## Сценарии

<!-- Tier 1 gate · зачем экран/флоу существует, до layout-решений. Не дублировать purpose.md (зачем фаза) — здесь гранулярность экрана/флоу, не всей фазы -->

**Цель:** <зачем этот экран/флоу — что получает пользователь/бизнес>
**Тон:** <нейтральный | срочный | дружелюбный | …>

<!-- 2–5 пунктов: что делает пользователь в UI -->

- …

## User flow

<!-- Tier 1 gate · happy path + 1–2 error paths; mermaid допустим -->

```mermaid
flowchart LR
  start[Вход] --> action[Действие]
  action --> success[Успех]
  action --> error[Ошибка]
```

## Компоновка по экранам

<!-- Tier 1 gate -->

| Экран | Primary action (текст + где) | Secondary | Pattern |
|-------|------------------------------|-----------|---------|
| … | … | … | page / modal / drawer / inline |

## Information hierarchy

<!-- Tier 1 gate · что видит пользователь 1 → 2 → 3 на ключевом экране -->

- …

## Layout sketch

<!-- Tier 1 gate · ASCII на каждый экран (регионы, primary action, states) + ссылка на preview/ ключевого; не pixel-perfect; не подменять покрытие одной ссылкой на preview -->

**Ключевой экран preview:** `preview/` (открыть `preview/index.html` или `preview/screen-*.html`)

**Polish loop:** <browser — шлифовка выполнена | недоступен — self-check по разметке>
<!-- ui-preview-polish-disclosure (sot) -->

### Экран: …

```text
┌─────────────────────────────┐
│ Заголовок                   │
│ Контекст / описание         │
│ [ Primary ]  [ Secondary ]  │
└─────────────────────────────┘
```

- Регионы: …
- Primary action: …
- States: см. States matrix

## High-fidelity needs

<!-- Tier 1 gate · HTML сверх ключевого экрана только при escalate (frontend-ux § E) -->

| Экран | Needed? | Почему (escalate-триггер или «not needed») |
|-------|---------|--------------------------------------------|
| … | needed / not needed | … |

## UX decisions

<!-- Заполнять, если layout/pattern/component отличается от Design source или § D generic; иначе «не применимо» -->

| Решение | Альтернативы | Почему выбрано | Floor intact |
|---------|--------------|----------------|--------------|
| … | … | … | да — states + confirm |

## Экраны и компоненты

| Что | Путь | Переиспользуем |
|-----|------|----------------|
| … | `…` | да / нет |

## States matrix

<!-- Tier 1 gate -->

| Экран | loading | empty | error | success |
|-------|---------|-------|-------|---------|
| … | … | … | … | … |

## Microcopy

<!-- Tier 1 gate · minimum: primary CTA + ошибки из flow -->

| Место | Текст |
|-------|-------|
| Заголовок | … |
| Primary CTA | … |
| Ошибка | … |

## Interaction rules

<!-- Tier 2: execute preflight · confirm, undo, keyboard, mobile sticky footer; или «не применимо» -->

- …

## Взаимодействие

<!-- клики, формы, навигация — коротко -->

- …

## Не делаем в UI

- …
