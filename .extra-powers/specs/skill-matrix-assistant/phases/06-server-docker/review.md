# Отчёт ревью

**Spec:** [spec.md](spec.md)  
**Дата:** 2026-12-19

## Archetypes

Archetypes: N/A — diff не переносит prose в `references/`, не расширяет policy/allowlist, не добавляет CLI-флаги и не меняет workflow skill/rule/pipeline.

## Adversarial

Adversarial: ran; agent `ses_d73622e5affeUHGiGiqKhzO1ce`

- Closed: конфиг сервера смешивался с глобальным `process.env` при переданном `env` → пути по умолчанию теперь вычисляются от корня проекта, добавлен тест с «отравленным» окружением.
- Closed: redaction не покрывал `project`, `source`, `type` артефакта и значения в `rejectedTasks` → маскировка расширена, добавлен API-тест.
- Closed: лог необработанной ошибки сериализовал `Error` со stack trace и абсолютными путями → логируются только имя и код ошибки.
- Closed: README/CLAUDE/правило проекта и JSDoc отставали от реализации, public seam был шире нужного → документация обновлена, добавлены краткие JSDoc, `src/server/index.ts` сужен.
- Closed: проверки §6 давали ложноположительный результат на экранированных путях и не покрывали запуск `dist/server/main.js`, `SIGTERM` и структуру compose → добавлены разбор JSON-ответов, spawn-тест main, структурная проверка `docker compose config` и проверка кода выхода после `docker compose stop`.

## Что проверяли

- diff vs `spec.md` §5–6 и `architecture.md`
- безопасность: маскировка секретов, отсутствие stack trace/путей в ответах и логах, body limit, non-root, `.dockerignore`, привязка порта к `127.0.0.1`
- контракты API: health/ready, прогресс, критерии, задачи, матчи, доказательства, изучение, ошибки 400/404/413/500
- версия матрицы из `config.matrixPath` и обратная совместимость CLI
- Docker: multi-stage сборка, seed-файлы в образе, named volume, сохранность задач после пересоздания контейнера, graceful shutdown
- документация, JSDoc, импортный seam, структурное здоровье файлов

## Находки

### Критичные

- Нет.

### Важные

- Нет открытых: все 5 находок независимого прохода исправлены в auto-fix (см. § Adversarial и § Auto-fix).

### Мелкие

- Нет.

## Deferred / cross-phase

- R1 (из плана) — UI может не закодировать `#` в `taskId` при запросе к API → `../../risks.md R1` (фаза `07-web-ui`). Новых deferred-находок ревью нет.

## Дополнения фазы

- [x] `architecture.md` — реализация совпадает с деревом и потоком; дерево дополнено файлами, появившимися при auto-fix (`tests/server-main.test.ts`, `tests/matching.test.ts`, `src/core/tasks/ingest.ts`).
- [ ] `frontend.md` — не применимо (файла нет).

## Соответствие spec

- [x] §1 результат — сервер, API, Docker/compose, тесты и документация работают; подтверждено проверками ниже.
- [x] §5 задачи — все deliverables выполнены; дополнительно исправлен redaction в `src/core/tasks/ingest.ts` по находке ревью.
- [x] §6 auto-критерии — см. § Verify ниже; manual/hybrid-критериев нет.

## Cleanup (embedded)

- [x] Orphan files/CSS — новых файлов без ссылок нет.
- [x] Imports — в новом коде нет `export *`; `src/server/index.ts` — узкий named seam; stub-файлов нет.
- [x] Код вне §5 — `src/core/tasks/ingest.ts` и `.claude/rules/project-context.md` изменены по находкам ревью; контракты не расширялись.
- [x] Файлы в каноничных путях проекта.

## Delegation (embedded)

- Реализация: main agent (один app, связанные файлы).
- Adversarial pass: Task `generalPurpose` readonly, `ses_d73622e5affeUHGiGiqKhzO1ce`.

## Auto-fix

1. `src/server/config.ts` — изолированы пути по умолчанию от `process.env`; `tests/server-config.test.ts` — тест с выставленными `APP_*`.
2. `src/core/tasks/ingest.ts` — маскируются `project`, `source`, `type`, `taskId` и `rejectedTasks`; `tests/server-api.test.ts` — тест на секреты в этих полях.
3. `src/server/errors.ts` — лог ошибки без `err`-объекта, stack trace и путей.
4. `README.md`, `CLAUDE.md`, `.claude/rules/project-context.md`, JSDoc в `src/server/**`, сужен `src/server/index.ts`.
5. `tests/server-api.test.ts` — проверка путей через разобранный JSON; `tests/server-main.test.ts` — spawn собранного сервера; `tools/smoke-server-docker.mjs` — структурная проверка compose и код выхода после SIGTERM.

Все находки исправлены за один цикл auto-fix; открытых Warning/Critical не осталось.

## Verify

- `npm run typecheck` — PASS
- `npm test` — PASS (15 файлов, 64 теста)
- `npm run build` — PASS
- `docker compose config` — PASS (сервис `api`, порт только на `127.0.0.1`, named volume `skill-matrix-data`, `APP_DATA_DIR=/app/data`, внутренний `PORT=3000`)
- `npm run smoke:docker` — PASS (сборка и запуск compose, non-root, `/health` 200, `/ready` 200, `/api/progress` 200, импорт задачи, сохранность после `down` + `up` с тем же volume, `docker compose stop` → exit code 0, очистка)

## Вердикт

Утверждено
