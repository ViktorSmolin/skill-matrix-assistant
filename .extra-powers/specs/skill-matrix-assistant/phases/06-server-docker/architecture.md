# Архитектура

**Фаза:** `06-server-docker`  
**Spec:** [spec.md](spec.md)

## 1. Обзор

```mermaid
flowchart TD
  Client["Клиент / будущий UI"] --> Server["src/server (Fastify)"]
  Smoke["Docker Compose / smoke"] --> Server
  Server --> Core["src/core (seams index.ts)"]
  Core --> Files["matrix/criteria/resources.seed.json"]
  Core --> Data["APP_DATA_DIR: profile/goal/tasks"]
  Server --> Health["/health, /ready"]
```

Сервер — тонкий HTTP-адаптер поверх существующего `src/core`. Он не содержит бизнес-правил и не читает внутренние файлы модулей напрямую: маршруты вызывают публичные функции через `index.ts`-seam, передавая пути из `ServerConfig`. Версия матрицы для ответов матчинга/доказательств берётся из `loadMatrixSeed(config.matrixPath)` на каждый запрос.

## 2. Дерево файлов

```text
NEW src/server/index.ts
NEW src/server/main.ts
NEW src/server/config.ts
NEW src/server/errors.ts
NEW src/server/app.ts
NEW src/server/routes/health.ts
NEW src/server/routes/progress.ts
NEW src/server/routes/criteria.ts
NEW src/server/routes/tasks.ts
NEW src/server/routes/matching.ts
NEW src/server/routes/evidence.ts
NEW src/server/routes/learning.ts
MODIFIED src/core/matching/engine.ts
MODIFIED src/core/tasks/ingest.ts
NEW tsconfig.build.json
NEW tests/server-config.test.ts
NEW tests/server-api.test.ts
NEW tests/server-main.test.ts
MODIFIED tests/matching.test.ts
NEW tools/smoke-server-docker.mjs
NEW Dockerfile
NEW .dockerignore
NEW docker-compose.yml
NEW .env.example
MODIFIED package.json
MODIFIED package-lock.json
MODIFIED .gitignore
MODIFIED README.md
MODIFIED CLAUDE.md
```

## 3. Поток данных

```mermaid
sequenceDiagram
  participant C as Клиент
  participant S as Fastify app.ts
  participant R as routes/*.ts
  participant Core as core (profile/tasks/matching/...)
  participant D as dataDir + seeds
  C->>S: GET /api/tasks/AB%231001/matches
  S->>R: маршрут matching.ts
  R->>Core: loadMatrixSeed(matrixPath), loadTasks(dataDir), loadCriteriaSeed(criteriaPath)
  R->>Core: matchTask(task, cards, criteriaVersion, matrixVersion)
  Core->>D: читает tasks.seed.json, criteria.seed.json, matrix.seed.json
  Core-->>R: MatchSuggestion[]
  R-->>C: 200 JSON
```

## 4. Контракты

`ServerConfig` (`src/server/config.ts`):
- `host` — `HOST` или `0.0.0.0`;
- `port` — `PORT` или `3000`, целое 1..65535;
- `logLevel` — `LOG_LEVEL` или `info` (`fatal|error|warn|info|debug|trace|silent`);
- `dataDir` — `resolveDataDir()`;
- `matrixPath`, `criteriaPath`, `resourcesPath` — соответствующие `resolve*Path()`;
- `now` — ISO-строка из `APP_NOW`, если задана (для детерминированного `study`/импорта).

`createApp(config, options?)`:
- `options.logger?: boolean` — `false` отключает логгер (для тестов);
- `bodyLimit: 1 MiB`;
- error handler возвращает `{ "error": { "code": "...", "message": "..." } }`;
- `HttpError(statusCode, code, message)` для 400/404; ошибки разбора JSON (`400`) и слишком большого тела (`413`) нормализуются в тот же формат; неизвестные ошибки → 500 `INTERNAL_ERROR` без stack trace и путей;
- `setNotFoundHandler` → 404 `NOT_FOUND` в том же формате.

Эндпоинты:

| Метод и путь | Ответ | Заметки |
|--------------|-------|---------|
| `GET /health` | `200 {status:"ok"}` | Liveness, данные не читает |
| `GET /ready` | `200 {status:"ready",checks}` или `503 {status:"not_ready",checks,failed}` | Проверяет dataDir (существование каталога и запись), matrix, criteria, resources, profile, goal, tasks; отказ — имена в `failed`, без путей/stack |
| `GET /api/progress` | `ProgressSnapshot` | `calculateProgress` на матрице из `config.matrixPath` |
| `GET /api/criteria` | `{criteriaVersion, items: CriteriaCard[]}` | Список карточек |
| `GET /api/criteria/:id` | `CriteriaCard` | 404, если карточки нет |
| `GET /api/tasks` | `{items: TaskCard[]}` | Только `projectType === "work"` |
| `GET /api/tasks/:taskId` | `TaskCard` | Только рабочая задача; 404 для отсутствующей/pet |
| `POST /api/tasks/import` | `ImportSummary` | Тело: массив задач или `{tasks:[...]}`; ошибка формы → 400; лимит тела → 413 |
| `GET /api/tasks/:taskId/matches` | `MatchSuggestion[]` | Детерминированный `matchTask`; `matrixVersion` из `config.matrixPath`; `taskId` в URL кодируется (`AB%231001`) |
| `GET /api/competences/:id/matches` | `MatchSuggestion[]` | Детерминированный `matchCompetence`; неизвестный id → 404 |
| `GET /api/tasks/:taskId/competences/:competenceId/plan` | `EvidencePlan` | 404, если задачи/компетенции/матча нет |
| `GET /api/tasks/:taskId/competences/:competenceId/pack` | `EvidencePack` JSON или Markdown | `?format=markdown` → `text/markdown`; на диск не пишет |
| `GET /api/competences/:id/study` | `StudyPlan` | `now` из `ServerConfig` (`APP_NOW` или текущее время) |

Общие правила:
- ответы JSON имеют `Content-Type: application/json; charset=utf-8`;
- pet-задачи не отдаются списком/деталями и не участвуют в матчах;
- импорт задач маскирует секреты силами `importTasks`;
- пакет доказательств через API не сохраняется в файл (никаких пользовательских путей);
- неизвестный `format` → 400 `BAD_REQUEST`.

## 5. Решения из spec

См. [spec.md](spec.md) §4: Fastify 5, конфиг из env, тонкий адаптер, API `/api`, только детерминированный матчинг по HTTP, единый формат ошибок, `health` vs `ready`, импорт задач через core, версия матрицы из явного пути, multi-stage non-root образ, compose с named volume и портом на `127.0.0.1`.

## 6. Границы модели

API рассчитан на доверенный локальный/корпоративный контур без авторизации; порт по умолчанию публикуется только на `127.0.0.1`. Он не заменяет CLI и не вызывает LLM; при появлении общего LLM-сценария для API потребуется вынести оркестрацию из `src/cli/match.ts` в отдельный сервис. Сервер работает с JSON-хранилищем в `APP_DATA_DIR`; при переходе на SQLite/Postgres меняются репозитории core, а контракты HTTP остаются прежними. Named volume `skill-matrix-data` создаётся с правами пользователя `app`; для bind-mount `./data` требуется доступ на запись для non-root.
