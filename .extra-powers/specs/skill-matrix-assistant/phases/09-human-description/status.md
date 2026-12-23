## Статус фазы

**Фаза:** `09-human-description`  
**Статус:** к реализации

> Статус инициативы — [../../status.md](../../status.md). Обновление через `/expd-status` (seals — user; auto — procedure из plan/init/execute: после Approved → `к реализации`).

### Артефакты

| Артефакт | Статус |
|----------|--------|
| `spec.md` | Approved |
| `architecture.md` | создан |
| `frontend.md` | создан |
| `preview/screen-human-description.html` | создан |
| `review.md` | — |
| `tests.md` | — |
| `test-session.md` | — |
| Реализация | не начата |

### Кратко

Подготовлен draft spec: app-скил «Описание», endpoint переработки через DeepSeek Harness, рантайм-кэш и hover/focus/click подсказка у знака `!` с fallback на исходный текст.

### Сделано

- Discovery: `analysis.md`, `purpose.md`, `architecture.md`, `frontend.md`, `preview/screen-human-description.html`.
- Черновик `spec.md` (Draft) с результатами, ограничениями, задачами и проверкой.
- Spec утверждён человеком, 2026-12-23.

### Осталось

- Реализовать (`/expd-execute`)
- Verify и review

### Расхождения с spec

Пока нет.

### Follow-up

-

### Cost timing

<!-- Ownership (только expd-status):
     started_at → «в работе» (один раз); ISO 8601 с часами, не date-only (см. cost-timing § Формат якорей);
     пустое на позднем sync не заполнять;
     finished_at → первый вход в «на тестировании» или «на ревью» (не сдвигать при повторном «на ревью»);
     review_started_at → первый вход в «на ревью» (once; прямой путь = finished_at;
     путь через «на тестировании» = момент этого перехода); upsert если строки нет;
     reopen → очистить в «—».
     ready_at → «готово» (один раз).
     agent_active_seconds / agent_time_basis / agent_time_quality → summary
     при finished_at; число не перезаписывать; reopen → очистить в «—».
     Chat-время не подставлять.
     cost-summary: частичная строка при finished_at; полная при «готово». -->

- **started_at:** —
- **finished_at:** —
- **review_started_at:** —
- **ready_at:** —
- **agent_active_seconds:** —
- **agent_time_basis:** —
- **agent_time_quality:** —
