# Спецификация

**Статус:** Approved  
<!-- Draft/Approved ≠ lifecycle; динамика — phase status.md -->
**Пакет:** `.extra-powers/specs/skill-matrix-assistant/`

**Стиль:** канон стиля — 08-02 «Стиль spec (фазы)» — [08-02](../../../../wiki/08-02-feature-packages.md).

**Уровень:** фаза — результат (§1), как делать (§4–5), проверка (§6), оценка трудозатрат (§7). Результат целиком — [../../context.md](../../context.md).

Ссылки: [index.md](index.md) · [purpose.md](purpose.md) · [analysis.md](analysis.md) · [architecture.md](architecture.md) · [status.md](status.md)

---

## 1. Результаты

- [x] В проекте есть отдельный сервер Fastify (`src/server`) поверх `src/core`: читает те же seed-файлы и `APP_DATA_DIR`, не дублирует бизнес-логику и сохраняет поведение CLI.
- [x] `GET /health` отвечает `200` без чтения данных; `GET /ready` проверяет доступность и запись в `APP_DATA_DIR`, загрузку матрицы, критериев, материалов, профиля/цели и хранилища задач — `200` при готовности и `503` со списком проблемных проверок.
- [x] HTTP API отдаёт прогресс, критерии, список/деталь/импорт рабочих задач, детерминированные матчи задачи и компетенции, план и пакет доказательств (JSON и Markdown), план изучения; версия матрицы в ответах берётся из явно загруженной матрицы.
- [x] Ошибки API приходят в едином JSON `{error:{code,message}}`; pet-задачи не отдаются и не матчатся; импорт маскирует секреты; пакет доказательств не пишется на диск через API; ответы об ошибках не содержат stack trace и путей.
- [x] `npm run build` собирает `dist/`, `Dockerfile` (multi-stage, non-root, healthcheck) и `docker-compose.yml` с named volume данных поднимают API; задачи сохраняются в volume после удаления и пересоздания контейнера.
- [x] Есть тесты API через Fastify `inject`, тесты конфига и автоматический Docker smoke; `README.md` и `CLAUDE.md` описывают запуск сервера, API и контейнера.

## 2. Область

### Делаем

- Модуль `src/server`: конфиг, приложение Fastify, маршруты, обработка ошибок, запуск и graceful shutdown.
- HTTP API над core: прогресс, критерии, задачи, матчи, доказательства, изучение, health/ready.
- Небольшая правка `src/core/matching/engine.ts`: убрать кэш `MATRIX_VERSION` и принимать версию матрицы параметром, чтобы сервер использовал `config.matrixPath`; CLI-поведение сохраняется.
- Сборка TypeScript в `dist/` (`tsconfig.build.json`, скрипты `build`, `start`, `dev:server`), зависимость `fastify` 5.x.
- `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `.env.example`, Docker smoke-скрипт.
- Тесты и обновление документации.

### Не делаем

- Веб-интерфейс React/Vite (фаза `07-web-ui`).
- Авторизацию, многопользовательский режим, TLS/балансировщик, Kubernetes/OpenShift-манифесты.
- LLM-матчинг через HTTP: CLI `match --llm` остаётся без изменений, API отдаёт детерминированный матчер.
- Запись `packs/` на диск через API, загрузку файлов, живые коннекторы Azure/Git/CI.
- Изменение контрактов seed-файлов и официального прогресса.

## 3. Ограничения

- **Стек:** TypeScript 5 strict ESM, Node.js 22+, Fastify 5 (единственная новая runtime-зависимость), Vitest; без ORM и новых error-библиотек.
- **Безопасность:** сервер работает в доверенном контуре без авторизации; compose публикует порт только на `127.0.0.1`; не логирует тела запросов и секреты; ошибки не содержат stack trace и пути к данным; `.dockerignore` исключает `node_modules`, `dist`, `data`, локальные JSON, `packs/`, `llm-runs/`, `sources/`, `.git`, `.env*`, тесты/утилиты; контейнер работает non-root.
- **Совместимость:** контракты core и поведение CLI не меняются; env `APP_DATA_DIR`, `APP_MATRIX_PATH`, `APP_CRITERIA_PATH`, `APP_RESOURCES_PATH`, `APP_NOW` сохраняются; `taskId` с `#` передаётся в пути в URL-кодировке (`AB%231001`) — см. `risks.md` R1 для фазы 07.
- **Производительность:** каждый запрос читает JSON-файлы через core без кэша (как CLI); лимит тела запроса 1 МиБ; `/health` не обращается к диску.
- **Контейнер:** образ на `node:22-alpine`, внутренний порт `3000`, данные в `/app/data`; named volume `skill-matrix-data` создаётся с владельцем `app`; bind-mount `./data` требует прав на запись для non-root.

## 4. Решения

| Решение | Выбор | Почему |
|---------|-------|--------|
| HTTP-фреймворк | Fastify 5 (`fastify@^5.12.10`) | Зафиксирован стеком; встроенный `inject` для тестов, логирование и graceful close |
| Конфиг | `loadServerConfig(env)` из `HOST`, `PORT`, `LOG_LEVEL`, `APP_*`; явные пути в core | Один источник настроек, тесты без глобальной подмены env |
| Граница модуля | `src/server` — тонкий адаптер, импорт только через `src/core/*/index.ts` | Бизнес-логика остаётся в core; сервер и CLI не расходятся |
| Версия матрицы | Убрать модульный кэш в matching; `matrixVersion` параметром из `loadMatrixSeed(config.matrixPath)` на запрос | `ServerConfig.matrixPath` должен реально влиять на ответы, а не только на прогресс |
| Префикс API | `/api/*`; `/health` и `/ready` — вне префикса | Удобно для healthcheck и будущего UI |
| Формат ответов | JSON; `/api/criteria` → `{criteriaVersion, items}`; списки задач → `{items}` | Предсказуемо для UI и тестов |
| Ошибки | Единый JSON `{error:{code,message}}`: 400 `BAD_REQUEST`, 404 `NOT_FOUND`, 413 `PAYLOAD_TOO_LARGE`, 500 `INTERNAL_ERROR` | Понятные коды без утечки stack trace и путей |
| `/health` vs `/ready` | `/health` — liveness без диска; `/ready` — проверка seed/профиля/цели/dataDir/tasks | Контейнер запускается даже без данных, но честно не готов к работе |
| LLM в API | Не включаем; CLI `--llm` не меняется | Не дублировать оркестрацию CLI и не добавлять скрытый fallback |
| Импорт задач | `POST /api/tasks/import` вызывает `importTasks` с `dataDir` и `now` | Сохраняет валидацию, redaction, pet-reject и идемпотентность |
| Пакет доказательств | `GET .../pack` возвращает JSON или Markdown (`format=markdown`), на диск не пишет | Безопасно: нет пользовательских путей и записи файлов из HTTP |
| Сборка | `tsconfig.build.json`: `rootDir: src`, `outDir: dist`, `noEmit: false` | Сохраняет глубину `PROJECT_ROOT` для fallback-путей core |
| Docker | Multi-stage `node:22-alpine`, `npm ci`, `npm run build`, `npm prune --omit=dev`; в runtime копируются `dist/`, `node_modules/`, `package*.json`, `matrix/criteria/resources.seed.json`; `mkdir /app/data` + `chown app:app`; non-root `app`; healthcheck `/health` | Минимальный образ, без dev-зависимостей и локальных данных, seed-файлы доступны от `/app` |
| Compose | Сервис `api`, порт `127.0.0.1:${HOST_PORT:-3000}:3000`, внутренний `PORT=3000`, `APP_DATA_DIR=/app/data`, named volume `skill-matrix-data:/app/data` | Данные сохраняются, non-root владелец тома корректен, порт не торчит наружу; `HOST_PORT` не меняет внутренний порт |
| Docker smoke | `tools/smoke-server-docker.mjs` поднимает compose с изолированным project name и свободным `HOST_PORT`, копирует фикстуры через `docker compose cp`, проверяет `/health`, `/ready`, `/api/progress`, импорт, затем `down` + повторный `up` с тем же volume и проверяет сохранность задачи; проверяет non-root `id -u`; убирает контейнеры и volume | Проверяет именно volume и пересоздание контейнера, а не writable layer |

## 5. Задачи

- [x] Добавить `fastify` в `dependencies` и обновить `package-lock.json`; добавить скрипты `dev:server`, `build`, `start`, `smoke:docker`; создать `tsconfig.build.json` (`rootDir: src`, `outDir: dist`, `noEmit: false`, `include: ["src"]`).
- [x] `src/core/matching/engine.ts`: убрать модульный кэш `MATRIX_VERSION`; добавить необязательный параметр `matrixVersion` в `matchTask`, `matchCompetence`, `matchTaskCompetence`; без параметра вычислять версию из `loadMatrixSeed()` на вызов (как раньше по смыслу, но без кэша); обновить `src/core/matching/index.ts` при необходимости; тест в `tests/matching.test.ts` на явный `matrixVersion`.
- [x] Создать `src/server/config.ts`: `ServerConfig`, `loadServerConfig(env)` с валидацией `PORT`/`LOG_LEVEL` и разрешением путей через `resolveDataDir`/`resolveMatrixPath`/`resolveCriteriaPath`/`resolveResourcesPath`, `APP_NOW`; тесты в `tests/server-config.test.ts`.
- [x] Создать `src/server/errors.ts`: `HttpError` и формирование JSON-ошибки; обработчик Fastify нормализует `HttpError`, ошибки JSON/лимита тела (400/413) и неизвестные ошибки (500 без stack trace и путей); `setNotFoundHandler` → 404.
- [x] Создать `src/server/app.ts`: `createApp(config, options?)` с `bodyLimit` 1 МиБ, отключением логгера в тестах, регистрацией маршрутов и единым error handler.
- [x] Создать маршруты `src/server/routes/health.ts` (`GET /health`, `GET /ready`), `progress.ts` (`GET /api/progress`), `criteria.ts` (`GET /api/criteria`, `GET /api/criteria/:id`). `ready` собирает все проверки и перечисляет только имена failed-проверок.
- [x] Создать `src/server/routes/tasks.ts`: `GET /api/tasks` (только `work`), `GET /api/tasks/:taskId`, `POST /api/tasks/import` (массив или `{tasks}`; валидация формы → 400; вызов `importTasks` с `dataDir`/`now`).
- [x] Создать `src/server/routes/matching.ts`: `GET /api/tasks/:taskId/matches` и `GET /api/competences/:id/matches` через детерминированные `matchTask`/`matchCompetence` с `matrixVersion` из `loadMatrixSeed(config.matrixPath)`; 404 для отсутствующих/pet/неизвестных сущностей.
- [x] Создать `src/server/routes/evidence.ts`: `GET /api/tasks/:taskId/competences/:competenceId/plan` и `GET .../pack` (JSON или `?format=markdown`); проверка задачи, компетенции, `work` и наличия матча; `matrixVersion` из `config.matrixPath`; без записи на диск.
- [x] Создать `src/server/routes/learning.ts`: `GET /api/competences/:id/study` с `now` из конфига; 404 для неизвестной компетенции.
- [x] Создать `src/server/index.ts` (узкий seam: `createApp`, `startServer`, `loadServerConfig`, типы) и `src/server/main.ts`: чтение конфига, listen, лог адреса, обработка `SIGTERM`/`SIGINT` с `app.close()`, exit ≠ 0 при ошибке старта.
- [x] Создать `tests/server-api.test.ts` (Fastify `inject` на временном `APP_DATA_DIR` с фикстурами): health, ready 503/200 и отказы по каждому компоненту, progress, criteria, импорт/список/деталь задач, фильтр pet, матчи в обе стороны, plan/pack JSON и markdown, study, 400/404/413, malformed JSON, неизвестный маршрут, 500 без stack/путей, маскировка секретов при импорте, сохранение задач в `tasks.seed.json`, `matrixVersion` из альтернативного `matrixPath`.
- [x] Создать `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `.env.example`; добавить `data/` в `.gitignore`; образ multi-stage, non-root, healthcheck `/health`, seed-файлы в `/app/`, named volume `skill-matrix-data:/app/data`, порт `127.0.0.1:${HOST_PORT:-3000}:3000`.
- [x] Создать `tools/smoke-server-docker.mjs`: `docker compose config` валиден; `compose up --build` с изолированным project name и свободным `HOST_PORT`; `docker compose cp` фикстур профиля/цели; проверка `/health` 200, `/ready` 200, `/api/progress` 200, non-root `id -u`; импорт задачи через API; `compose down` без удаления volume, повторный `up`, проверка сохранности задачи в `GET /api/tasks`; очистка контейнеров/volume/временных файлов.
- [x] Обновить `README.md` и `CLAUDE.md`: команды `npm run dev:server`, `npm run build`, `npm start`, `npm run smoke:docker`, `docker compose up --build`, список HTTP-эндпоинтов, подготовка данных через `docker compose cp` (или bind-mount `./data`), переменные `HOST`, `PORT`, `LOG_LEVEL`, `HOST_PORT`, `APP_*`.

## 6. Проверка

```bash
npm run typecheck
npm test
npm run build
docker compose config
npm run smoke:docker
```

### Критерии приёмки

- [x] [auto] `npm run typecheck` — exit 0.
- [x] [auto] `npm test` — все тесты зелёные; `tests/server-config.test.ts` проверяет значения по умолчанию, env-override путей/порта/уровня логов и ошибку на некорректный `PORT`/`LOG_LEVEL`.
- [x] [auto] `tests/server-api.test.ts`: `GET /health` → 200 без файлов данных; `GET /ready` → 503 при отсутствии данных, отсутствующем/некаталоговом `APP_DATA_DIR`, битом `tasks.seed.json`, отсутствующей матрице/критериях/материалах, и 200 после копирования фикстур; в 503 есть `failed` с именами проверок и нет stack/путей; `GET /api/progress` → `ProgressSnapshot`; `POST /api/tasks/import` с фикстурой → `ImportSummary`, `GET /api/tasks` содержит `AB#1001` и не содержит `PET#1`; `GET /api/tasks/AB%231001` → карточка; `GET /api/tasks/AB%231001/matches` → массив с `8375`; `GET /api/competences/8375/matches` → только рабочие задачи; `GET .../plan` → `EvidencePlan`; `GET .../pack` → `EvidencePack`, а с `format=markdown` — `text/markdown` с секциями; `GET /api/competences/8375/study` → `StudyPlan` на дату `APP_NOW`; `GET /api/criteria` и `/api/criteria/8375` → карточки.
- [x] [auto] `tests/server-api.test.ts`: неизвестная задача/компетенция/матч → 404 с JSON `{error:{code,message}}`; неверный id → 400; неверная форма тела импорта → 400; битый JSON → 400; тело больше 1 МиБ → 413; неизвестный маршрут → 404 в том же формате; `GET /api/tasks/PET%231` → 404; импорт задачи с `password=...` сохраняет маску и `secretsDetected=true`; при отсутствующей матрице `GET /api/progress` → 500 `INTERNAL_ERROR`, в теле нет `stack`, `C:\`, `matrix.seed.json` и временного пути.
- [x] [auto] `tests/server-api.test.ts`: `matrixVersion` в `MatchSuggestion` и `EvidencePack` равен версии матрицы из `config.matrixPath` (временная копия `matrix.seed.json` с изменённой версией), а не версии из корня проекта; `matchTask`/`matchCompetence` с явным `matrixVersion` возвращают его в ответе.
- [x] [auto] `npm run build` — exit 0; запуск `node dist/server/main.js` с временным `APP_DATA_DIR` и фикстурами на свободном порту отвечает `/ready` 200 и `/api/progress` 200; процесс завершается по `SIGTERM` без ошибок.
- [x] [auto] `npm run smoke:docker` — `docker compose config` exit 0; compose собирает и поднимает `api`; контейнер работает non-root (`id -u` ≠ 0); `/health` 200; после `docker compose cp` фикстур `/ready` 200 и `/api/progress` 200; импортированная через API задача видна в `GET /api/tasks`; после `docker compose down` и нового `up` с тем же volume задача сохраняется; скрипт завершается exit 0 и убирает контейнеры/volume.
- [x] [auto] `docker compose config` — exit 0, в конфиге сервис `api`, named volume `skill-matrix-data:/app/data`, `APP_DATA_DIR=/app/data`, порт `127.0.0.1:${HOST_PORT:-3000}:3000`, внутренний `PORT=3000`.

## 7. Оценка трудозатрат

- **Ручная разработка (оценка), часы:** 16
- **Кто оценивал:** агент (plan-phase)

---

## Дополнения

| Файл | Нужен | Статус |
|------|-------|--------|
| [questions.md](questions.md) | нет | — |
| [architecture.md](architecture.md) | да | создан |
| [frontend.md](frontend.md) | нет | — |
| [review.md](review.md) | после review | — |

Канон: `.extra-powers/specs/_template/_supplements/`
