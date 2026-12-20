## Статус фазы

**Фаза:** `08-competence-detail`  
**Статус:** на тестировании

> Статус инициативы — [../../status.md](../../status.md). Обновление через `/expd-status` (seals — user; auto — procedure из plan/init/execute: после Approved → `к реализации`).

### Артефакты

| Артефакт | Статус |
|----------|--------|
| `spec.md` |  Approved  |
| `architecture.md` |  есть  |
| `frontend.md` |  есть  |
| `preview/screen-competence.html` | создан |
| `review.md` |  есть  |
| `tests.md` |  есть  |
| `test-session.md` |  —  |
| Реализация |   на тестировании   |

### Кратко

Подготовлен draft spec: экран компетенции с двумя колонками, API `GET /api/competences/:id`, fallback для неполных данных и wireframe preview.

### Сделано

- Discovery: `analysis.md`, `purpose.md`, `architecture.md`, `frontend.md`, `preview/screen-competence.html`.
- Черновик `spec.md` (Draft) с результатами, границами, задачами и проверкой.
- Spec утверждён человеком, 2026-12-20.

### Осталось

- Verify и review

### Расхождения с spec

- В `web/src/components/AsyncState.tsx` добавлен опциональный `title` для `ErrorState`, чтобы экран компетенции показывал «Не удалось загрузить компетенцию» без дублирования разметки ошибки. Существующие вызовы не затронуты.
- По запросу пользователя в заголовке блока «Описание» добавлен значок `!` с popover «Что требуется»: простыми словами показывает требование, пакет доказательств и чек-лист из карточки критериев; при отсутствии критериев объясняет, что требования не заполнены.
- Этап 1 удаления статики: экран компетенции больше не показывает материалы из `resources.seed.json`; материалы ищет DeepSeek Harness через `POST /api/competences/:id/materials/search` (`src/core/deepseekHarness`). `resources.seed.json` пока остаётся для legacy `GET /api/competences/:id/study` и CLI `study`; удаление seed и перевод CLI — следующий этап. Для живого DSH нужен `DEEPSEEK_API_KEY` в окружении сервера (иначе 503).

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

- **started_at:** 2026-12-20T22:43:42+07:00
- **finished_at:** 2026-12-20T22:54:38+07:00
- **manual_after_basis:** Фаза 08: ядро детали + API + экран на 300 строк + маршруты/клиент + тесты и документация
- **blocked_seconds_at_finished:** 0
- **review_started_at:** —
- **ready_at:** —
- **agent_active_seconds:** 1080
- **agent_time_basis:** lease_elapsed
- **agent_time_quality:** approximate
