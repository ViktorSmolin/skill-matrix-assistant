## Статус фазы

**Фаза:** `07-web-ui`  
**Статус:** на тестировании

> Статус инициативы — [../../status.md](../../status.md). Обновление через `/expd-status` (seals — user; auto — procedure из plan/init/execute: после Approved → `к реализации`).

### Артефакты

| Артефакт | Статус |
|----------|--------|
| `spec.md` |  Approved  |
| `architecture.md` |  есть  |
| `frontend.md` |  есть  |
| `review.md` |  есть  |
| `tests.md` |  есть  |
| `test-session.md` |  —  |
| Реализация |  на тестировании  |

### Кратко

SPA на React 19 + Vite поверх Fastify API: прогресс, задачи с импортом JSON, задача и матчи, пакет доказательств; закрывает R1 по кодированию `taskId`.

### Сделано

- Создана папка фазы, `purpose.md`, `analysis.md`, `architecture.md`, `frontend.md`, `spec.md` (Draft).
- Подготовлен монохромный wireframe ключевого экрана `preview/screen-task.html`, polish loop выполнен в браузере.
- Spec утверждён человеком, 2026-12-19.
- Реализовано SPA `web/` (React 19 + Vite): экраны прогресса, задач с импортом JSON, задачи/матчей, пакета доказательств и 404; API-клиент с кодированием `taskId`, hash-роутинг, состояния загрузки/пустоты/ошибки, адаптив 375px.
- Verify: `npm run typecheck`, целевые web-тесты (4 файла, 9 тестов), `npm test` (19 файлов, 73 теста), `npm run build`, `npm run build:web` — PASS; браузерный smoke выполнен.
- Встроенный review + adversarial pass: 4 находки и WIG-замечания закрыты за один auto-fix; R1 переведён в `mitigated`.
- `tests.md` создан (7 user-кейсов, формат валиден, 0/7 pending).

### Осталось

- Пройти `/expo-run-tests` (7 кейсов)
- Ревью человеком и seal

### Расхождения с spec

- `vitest.config.ts`: `testTimeout` поднят с 15 с до 45 с из-за параллельного запуска тяжёлых CLI/server-main тестов вместе с веб-тестами; обосновано в `architecture.md`.
- Дополнительно к §5: добавлены `web/src/__tests__/client.test.ts`, JSDoc к публичным экспортам, WIG-правки (`skip-link`, `prefers-reduced-motion`, атрибуты полей, `theme-color`); контракты API и сервера не менялись.
- По отдельному запросу пользователя после реализации добавлено удаление рабочей задачи: `DELETE /api/tasks/:taskId`, кнопка «Удалить» с модальным подтверждением в списке и карточке задачи; вне §2 исходного scope, покрыто `tests/server-api.test.ts`.
- По запросу пользователя добавлена форма «Добавить задачу» / «Редактировать» с понятными полями вместо ручного JSON (payload собирает `web/src/utils/taskForm.ts`, JSON-импорт оставлен как дополнительный способ), покрыто `web/src/__tests__/taskForm.test.ts`.
- По запросу пользователя добавлена интеграция с матрицей компетенций: Keycloak-вход в UI и `POST /api/skill-matrix/sync` на сервере; подтягиваются подтверждённые/изучаемые компетенции и официальный плановый уровень (`get_competences`, `find_by_specialization`, `get_levels`), обновляются `profile.seed.json` и `goal.seed.json`, покрыто `tests/skill-matrix-sync.test.ts`.
- По запросу пользователя UI переведён на Material UI 7 (`web/src/theme.ts`, компоненты/страницы на MUI); блок «Следующие действия» убран с экрана прогресса, вместо него показываются официальный план матрицы, изучаемые и защищённые компетенции. Плоский CSS из исходного spec заменён темой MUI + минимальным `styles.css`.
- По запросу пользователя добавлена тёмная тема MUI и переключатель светлая/тёмная в шапке с сохранением выбора в `localStorage` (по умолчанию тёмная).
- По запросу пользователя добавлена загрузка Excel-матрицы через приложение: `POST /api/skill-matrix/matrix/import`, кнопка «Загрузить матрицу (.xlsx)» на экране «Прогресс», парсер `src/core/matrix/importExcel.ts`; `matrix.seed.json` обновлён из `Competency_matrix_report.xlsx` (101 компетенция), `thresholds` сохранены, покрыто `tests/matrix-import.test.ts`.
- По запросу пользователя экран «Прогресс» переведён только на официальные данные матрицы: удалены локальные блоки «Уровни», «Категории» и локальные «Пробелы»; блок «Пробелы» показывает `missing_competences` и `missing_clusters` из `official`.
- По запросу пользователя защищённые компетенции вынесены на отдельный экран «Защищённые» (`#/confirmed`); вход/выход Keycloak и кнопки «Обновить из матрицы» / «Загрузить матрицу (.xlsx)» перенесены в шапку, кнопка «Открыть задачи» убрана как дублирующая навигацию.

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

- **started_at:** 2026-12-19T12:25:27+07:00
- **finished_at:** 2026-12-19T12:39:09+07:00
- **manual_after_basis:** 20+ новых файлов web: 5 экранов, API-клиент, хуки, стили, 4 теста, Vite/TS-конфиг и документация; импорт JSON, скачивание/копирование, адаптив 375px
- **blocked_seconds_at_finished:** 0
- **review_started_at:** —
- **ready_at:** —
- **agent_active_seconds:** 1394
- **agent_time_basis:** lease_elapsed
- **agent_time_quality:** approximate
