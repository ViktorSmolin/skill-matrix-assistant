# Skill Matrix Assistant — личный помощник по закрытию компетенций

> **Для себя:** превращает реальные **рабочие** задачи в доказательства для матрицы компетенций PRG.FRNT и подсказывает, чего не хватает до следующего уровня/цели.

## Зачем это

- Матрица большая (101 актуальная компетенция), а вручную сопоставлять рабочие задачи с критериями долго.
- Нужно понимать: что уже закрыто, сколько осталось, какую рабочую задачу использовать и каких артефактов не хватает.
- Приложение — **навигатор и органайзер**. Оно **не закрывает** компетенции само, **не** отправляет ничего проверяющему и **не** меняет официальный прогресс.

## Правила (жёсткие)

1. **Только рабочие проекты.** Pet-проекты не засчитываются и в матчинг не попадают.
2. **Официальный прогресс** меняется только после подтверждения проверяющего (или импорта статуса `confirmed`). Подсказки матчера — это «потенциал».
3. **Автоподтверждения нет.** Финальное слово — за проверяющим (Токаренко П.В.).
4. **Без выдуманных доказательств.** Только реальные ссылки/файлы из рабочих задач и CI.
5. **Секреты и персональные данные** не уходят в LLM и не коммитятся в git.
6. **Цель — настраиваемая** (сейчас Middle+), Middle+ не является конечной точкой.

## Что уже есть в репозитории

| Файл / папка | Назначение |
| --- | --- |
| `matrix.seed.json` | Каноническая матрица (101 актуальная компетенция, уровни, баллы, критерии, `expiredAt`, `isDraft`) |
| `criteria.seed.json`, `CRITERIA_CATALOG.md` | 18 приоритетных карточек критериев: 11 AI Engineering + 7 гейта Trainee |
| `SMOLIN_COMPETENCIES.md` | Персональный срез: профиль, все компетенции с критериями, roadmap до Middle+ на 26 недель, архив |
| `APP_SCHEME.md` | Схема приложения, 8 блоков, логика, взаимодействие, факты по skill-matrix, решения |
| `SYSTEM_DESIGN.md` | Системный дизайн MVP: модули, файлы, CLI, схемы данных, тесты |
| `tools/import-matrix.js` | Импорт новой матрицы (XLSX/JSON), валидация, diff |
| `tools/generate_smolin_md.js`, `tools/generate_criteria_catalog.js` | Генераторы документов из seed-файлов |
| `src/`, `web/`, `Dockerfile`, `docker-compose.yml` | Реализация core, CLI, Fastify API, веб-интерфейса и контейнера |
| `sources/prod/` | Сырые выгрузки API (персональные данные; в `.gitignore`) |

## Стек

**TypeScript 5.x (strict, ESM) + Node.js 22.12+**, CLI-first, JSON-файлы, Vitest; Fastify-сервер, Docker и веб-интерфейс на React 19 + Vite + Material UI 7 уже в проекте. Kubernetes не задача проекта (манифесты — от платформенной команды при деплое в OpenShift). Подробно — `SYSTEM_DESIGN.md`.

## Как запускается CLI

```powershell
npm run dev -- progress
npm run dev -- progress --json
npm run dev -- task import --file tasks.json
npm run dev -- task list
npm run dev -- match task AB#12345
npm run dev -- match competence 8375
npm run dev -- plan 8375 AB#12345
npm run dev -- pack 8375 AB#12345 --out pack.md
npm run dev -- study 8375
```

Подробности — в `SYSTEM_DESIGN.md` и `CLAUDE.md`.

## Веб-интерфейс

SPA на React 19 + Vite + Material UI 7 в `web/` работает поверх Fastify API. Темы MUI — `web/src/theme.ts` (светлая/тёмная, переключатель в шапке, выбор хранится в `localStorage`), глобальные стили — `web/src/styles.css`. Запустите API и UI в двух терминалах:

```powershell
npm run dev:server
npm run dev:web
```

UI откроется на `http://localhost:5173`; запросы `/api` проксируются на `http://127.0.0.1:3000` (переопределяется через `VITE_API_PROXY_TARGET` в `.env`). Для ручной проверки подготовьте `APP_DATA_DIR` с копиями `tests/fixtures/profile.seed.json`, `goal.seed.json`, `tasks.seed.json`.

Экраны: «Прогресс», «Задачи» (список, форма добавления/редактирования задачи, импорт JSON и удаление с подтверждением), «Защищённые» (`#/confirmed`), «Компетенция» (`#/competences/:id` — требования к защите, поля матрицы, проверяющий и материалы для изучения в двух колонках), «Задача и матчи», «Пакет доказательств» (скачивание Markdown и копирование комментария). Карточки «Компетенции на изучении» на «Прогрессе» ведут на экран компетенции. Переходы на задачу и пакет используют hash-маршруты и кодируют `taskId` с `#`: `#/tasks/AB%231001`. Вход/выход через Keycloak и кнопки обновления/загрузки матрицы находятся в шапке приложения.

Матрицу компетенций можно обновить из Excel прямо в приложении: на экране «Прогресс» кнопка **«Загрузить матрицу (.xlsx)»** разбирает файл, валидирует его и атомарно обновляет `matrix.seed.json` (пороги и остальные метаданные сохраняются). Поддерживается формат `Competency_matrix_report.xlsx`.

Сборка и предпросмотр:

```powershell
npm run build:web
npm run preview:web
```

`dist/web` — статическая сборка; `preview` также проксирует `/api`. `VITE_API_BASE_URL` — только пустое значение или относительный путь (same-origin); cross-origin-запросы без reverse proxy не поддерживаются.

### Синхронизация с матрицей компетенций

На экране «Прогресс» есть вход через Keycloak и кнопка **«Обновить из матрицы»**. После входа приложение через сервер запрашивает у матрицы компетенций:

- `person/get_competences?person_id=...` — подтверждённые и изучаемые компетенции (с фильтром по актуальному справочнику `competence/find_by_specialization?spec_id=...`);
- `person/get_levels?person_id=...&matrix_kind=employee` — официальный плановый уровень, баллы, остаток и пробелы.

Сервер обновляет локальные `profile.seed.json` и цель `goal.seed.json` (официальный плановый уровень матрицы), а также сохраняет официальный снимок уровней для отображения на экране прогресса. Экран «Прогресс» показывает только официальные данные матрицы: уровни, баллы, остатки, пробелы (`missing_competences` / `missing_clusters`), изучаемые и подтверждённые компетенции; локальные расчёты категорий и пробелов в UI не используются. Bearer-токен передаётся только в памяти браузера и в заголовке запроса к локальному API; в файлы не сохраняется.

Переменные окружения:

- `VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM`, `VITE_KEYCLOAK_CLIENT_ID` — параметры Keycloak (по умолчанию prod-клиент матрицы);
- `VITE_KEYCLOAK_REDIRECT_URI` — необязательный redirect URI (по умолчанию текущий origin);
- `SKILL_MATRIX_API_URL` — API матрицы (по умолчанию `https://skill-matrix.apps.ocpp.sib.evraz.com/api`).

## Сервер и Docker

HTTP API на Fastify поверх той же логики:

```powershell
npm run dev:server
# или собрать и запустить
npm run build
npm start
# или в контейнере
docker compose up --build -d
```

Эндпоинты:

- `GET /health`, `GET /ready`
- `GET /api/progress`
- `GET /api/criteria`, `GET /api/criteria/:id`
- `GET /api/tasks`, `GET /api/tasks/:taskId`, `DELETE /api/tasks/:taskId`, `POST /api/tasks/import`
- `GET /api/tasks/:taskId/matches`, `GET /api/competences/:id/matches`
- `GET /api/tasks/:taskId/competences/:competenceId/plan`
- `GET /api/tasks/:taskId/competences/:competenceId/pack` (`?format=markdown`)
- `GET /api/competences/:id` — агрегированная карточка компетенции (матрица, критерии, проверяющий, `studyPlan`; 404 для неизвестного id)
- `GET /api/competences/:id/study`
- `POST /api/skill-matrix/matrix/import?fileName=...` — загрузка Excel-матрицы (тело запроса — бинарный `.xlsx`)

`taskId` с `#` в пути кодируется: `/api/tasks/AB%231001`. Ошибки приходят в JSON `{ "error": { "code": "...", "message": "..." } }`.

Данные контейнера лежат в named volume `skill-matrix-data` (`/app/data`). После `docker compose up -d` скопируйте локальные `profile.seed.json` и `goal.seed.json`:

```powershell
docker compose cp profile.seed.json api:/app/data/profile.seed.json
docker compose cp goal.seed.json api:/app/data/goal.seed.json
```

Можно вместо этого смонтировать `./data:/app/data` — тогда каталог должен быть доступен на запись non-root пользователю контейнера. Переменные окружения: `HOST`, `PORT` (внутри контейнера `3000`), `HOST_PORT` (порт на `127.0.0.1`), `LOG_LEVEL`, `APP_DATA_DIR`, `APP_MATRIX_PATH`, `APP_CRITERIA_PATH`, `APP_RESOURCES_PATH`, `APP_NOW`. `npm run smoke:docker` собирает compose, проверяет API и сохранность задачи после пересоздания контейнера.

## Глоссарий

- **Компетенция** — элемент матрицы (`id`, название, кластер, уровни/баллы, критерии).
- **Критерий (ККО)** — «Контрольно-оценочные средства»: что должно быть выполнено.
- **Индикатор** — какие артефакты/доказательства подтверждают критерий.
- **Полезные ресурсы** — поле `artifacts` матрицы (ссылки/материалы).
- **Доказательство / артефакт** — ссылка или файл из рабочей задачи: PR, CI, spec, тест, лог, ADR, скриншот, дашборд.
- **Матч (`MatchSuggestion`)** — гипотеза «задача подходит под компетенцию» с `verdict`, `confidence`, что уже есть и чего не хватает.
- **`needs_evidence`** — подходит частично, есть пробелы; **`ready_for_review`** — все обязательные артефакты и критерии есть.
- **`EvidencePack`** — пакет для проверяющего: файлы, ссылки (URL + название), комментарий к защите, чек-лист.
- **Официальный прогресс** — баллы/уровни по подтверждённым компетенциям (`confirmed`).
- **Потенциал** — то, что пока только предложено/собрано/изучено, на баллы не влияет.
- **Утверждённый уровень** — из SAP/внешней системы; **заработанный** — расчёт по матрице; **следующий** — ближайшая ступень; **целевой** — выбранная цель (сейчас Middle+).
- **Work / Pet** — рабочий проект / личный проект (pet не засчитывается).
- **Harness / LLM-адаптер** — сменный слой вызова модели (mock / local / approved gateway / DeepSeek Harness).

## Статус

- Логика 8 блоков и схема — зафиксированы (`APP_SCHEME.md`).
- Матрица, критерии, персональный профиль и roadmap — зафиксированы.
- Реализованы CLI-сценарии (профиль/прогресс, задачи/матчинг, доказательства, опциональный LLM, обучение), Fastify API, Docker-запуск и веб-интерфейс на React 19 + Vite.
- Осталось пройти ручные браузерные сценарии из `tests.md` фазы `07-web-ui`.
