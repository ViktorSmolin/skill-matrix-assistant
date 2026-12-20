## Статус фазы

**Фаза:** `01-<slug>`  
**Статус:** в плане

> Статус инициативы — [../../status.md](../../status.md). Обновление через `/expd-status` (seals — user; auto — procedure из plan/init/execute: после Approved → `к реализации`).

### Артефакты

| Артефакт | Статус |
|----------|--------|
| `spec.md` | Draft |
| `architecture.md` | — |
| `frontend.md` | — |
| `review.md` | — |
| `tests.md` | — |
| `test-session.md` | — |
| Реализация | не начата |

### Кратко

кратко — факты фазы. Шаблон скопирован.

### Сделано

- Скопирован шаблон

### Осталось

<!-- после Approved не держать «утвердить spec» в Осталось — убирает expd-plan -->
- Заполнить и утвердить spec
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
