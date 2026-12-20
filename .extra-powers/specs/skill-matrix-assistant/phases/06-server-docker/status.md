## Статус фазы

**Фаза:** `06-server-docker`  
**Статус:** готово

> Статус инициативы — [../../status.md](../../status.md). Обновление через `/expd-status` (seals — user; auto — procedure из plan/init/execute: после Approved → `к реализации`).

### Артефакты

| Артефакт | Статус |
|----------|--------|
| `spec.md` |  Approved  |
| `architecture.md` |   есть   |
| `frontend.md` |   —   |
| `review.md` |   есть   |
| `tests.md` |   —   |
| `test-session.md` |   —   |
| Реализация |   готово   |

### Кратко

Fastify HTTP API поверх `src/core`, health/ready, Docker-образ и compose с named volume данных.

### Сделано

- Создана папка фазы, `purpose.md`, `analysis.md`, `architecture.md`, `spec.md` (Draft).
- План прошёл независимый review pass: Critical и Warning исправлены (версия матрицы из явного пути, seed-файлы в образе, named volume/non-root, отказные проверки), R1 по URL-кодированию `taskId` вынесен в `risks.md`.
- Spec утверждён человеком, 2026-12-19.
- Реализованы `src/server` (Fastify), маршруты API, health/ready, конфиг, ошибки, graceful shutdown; `src/core/matching` принимает `matrixVersion` из явного пути; redaction задач расширен по находке ревью.
- Добавлены Dockerfile, compose с named volume, `.dockerignore`, `.env.example`, smoke-скрипт, тесты API/конфига/main; обновлены README, CLAUDE и правило проекта.
- Verify: `npm run typecheck`, `npm test` (15 файлов, 64 теста), `npm run build`, `docker compose config`, `npm run smoke:docker` — PASS.
- Встроенный review + adversarial pass: 5 находок исправлены за один auto-fix, открытых Warning/Critical нет.

### Осталось

- Ревью человеком и seal

### Расхождения с spec

- Дополнительно к §5 по находкам встроенного review: расширен redaction в `src/core/tasks/ingest.ts` (`project`, `source`, `type`, `taskId`, `rejectedTasks`), добавлены `tests/server-main.test.ts` и `tests/matching.test.ts`, обновлено `.claude/rules/project-context.md`. Контракты API и seed-файлов не менялись.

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

- **started_at:** 2026-12-19T11:37:19+07:00
- **finished_at:** 2026-12-19T11:52:47+07:00
- **manual_after_basis:** 12 модулей сервера/маршрутов, 4 тестовых файла, Docker/compose/smoke и документация; API, ошибки, graceful shutdown, контейнер
- **blocked_seconds_at_review_started:** 0
- **blocked_seconds_at_finished:** 0
- **review_started_at:** 2026-12-19T11:52:47+07:00
- **ready_at:** 2026-12-19T11:54:45+07:00
- **agent_active_seconds:** 1434
- **agent_time_basis:** lease_elapsed
- **agent_time_quality:** approximate
