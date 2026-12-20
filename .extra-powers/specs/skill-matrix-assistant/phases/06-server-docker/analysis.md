# Анализ

## Что уже есть

- `src/core/` содержит готовые блоки без привязки к HTTP/CLI: `profile` (профиль, цель, `calculateProgress`), `matrix`, `criteria`, `tasks` (`loadTasks`, `importTasks`, redaction), `matching` (`matchTask`, `matchCompetence`), `evidence` (`buildEvidencePlan`, `buildEvidencePack`, `formatEvidencePackMarkdown`), `learning` (`buildStudyPlan`), `llm` (опциональный CLI-адаптер).
- `src/cli/` — тонкий адаптер: `progress`, `task`, `match`, `plan`, `pack`, `study`; оркестрация повторяет вызовы core и печать текста/JSON.
- Пути задаются через env: `APP_DATA_DIR` (по умолчанию корень проекта), `APP_MATRIX_PATH`, `APP_CRITERIA_PATH`, `APP_RESOURCES_PATH`, `APP_NOW` (для `study`). Загрузчики core принимают явные пути/`dataDir`, поэтому сервер может передавать конфиг без глобальной подмены env.
- **Найдено при ревью плана:** `src/core/matching/engine.ts:6-12` кэширует `MATRIX_VERSION` на импорте модуля через `loadMatrixSeed()` без явного пути. Для сервера это ломает контракт `ServerConfig.matrixPath`. В этой фазе кэш убирается, а `matrixVersion` передаётся параметром из явно загруженной матрицы.
- В проекте пока нет `src/server/`, `Dockerfile`, `docker-compose.yml`, `tsconfig.build.json`; в `package.json` только dev-зависимости и скрипты `dev`, `typecheck`, `test`; `fastify` не установлен.
- Тесты: 12 файлов, 41 тест, Vitest; фикстуры `tests/fixtures/{profile,goal,tasks}.seed.json`.
- Docker доступен в окружении: `docker 29.9.3`, `docker compose v5.7.0`; npm-реестр доступен (`fastify` latest 5.12.10).
- В корневом `index.md` § Фазы строка `06-server-docker` добавлена в ходе планирования; в `roadmap.md`/`status.md` строка уже была.

## Источники контекста

| Источник | Запрос / путь | Заметки |
|----------|---------------|---------|
| Qdrant | `expa-search "Fastify server Docker health ready volume APP_DATA_DIR API contract"` | `CLAUDE.md`, `.claude/rules/project-context.md`, `SYSTEM_DESIGN.md`, `README.md`; коллекция `skill-matrix-assistant-docs` — ready, 59 points |
| Qdrant | `expa-search "core module public contracts CLI adapters storage paths config environment"` | `src/core` seams, phase `01`/`02`/`03`/`04` architecture/spec; контракты `ProgressSnapshot`, `MatchSuggestion`, `EvidencePlan/Pack`, `StudyPlan` |
| Files | `SYSTEM_DESIGN.md` §2, §11 | План: `src/server`, Fastify, `/health`/`/ready`, multi-stage Docker, non-root, compose + volume |
| Files | `APP_SCHEME.md` §9–11, решения | Стек: Fastify позже, React 19 + Vite позже, Docker; Kubernetes не задача |
| Files | `src/core/*/index.ts`, `src/cli/*.ts` | Публичные функции и сигнатуры для API; CLI как образец тонкого адаптера |
| Files | `src/core/matching/engine.ts` | Кэш `MATRIX_VERSION` на импорте — исправляется в фазе |
| Files | `tests/fixtures/*.seed.json` | Анонимизированные данные для интеграционных тестов сервера |
| `_raw` | `_raw/system-design.md`, `_raw/app-scheme.md` | Дистиллят в spec/analysis; целиком не копируется |

Context7: явный probe — инструмент Context7 отсутствует в текущей сессии, поэтому `DEGRADED`; внешние детали Fastify 5 сверяются по известному контракту и проверяются через typecheck/tests. Решения по Fastify приняты без Context7.

Журнал `user-intake.md`: тег `06-server-docker` найден — «Сервер Fastify и Docker позже; Kubernetes не задача проекта»; тезис перенесён в `purpose.md` с маркером `<!-- user-intake-transplant -->`.

## Точки интеграции

| Зона | Путь / модуль | Заметки |
|------|---------------|---------|
| Профиль и прогресс | `src/core/profile/index.ts` | `loadProfileAndGoal(dataDir)`, `loadProfileSeed`, `loadGoalSeed`, `calculateProgress(matrix, profile, goal)` |
| Матрица | `src/core/matrix/index.ts` | `loadMatrixSeed(path?)`, `resolveMatrixPath()` |
| Критерии | `src/core/criteria/index.ts` | `loadCriteriaSeed(path?)`, `listCriteriaCards`, `getCriteriaCard`, `getCriteriaVersion`, `resolveCriteriaPath` |
| Задачи | `src/core/tasks/index.ts` | `loadTasks(dataDir?)`, `importTasks(input, {dataDir, now})`, `TaskCard`; `resolveDataDir` |
| Матчинг | `src/core/matching/index.ts` | `matchTask`, `matchCompetence`, `matchTaskCompetence`; добавить параметр `matrixVersion` и убрать модульный кэш |
| Доказательства | `src/core/evidence/index.ts` | `buildEvidencePlan`, `buildEvidencePack`, `formatEvidencePackMarkdown` |
| Изучение | `src/core/learning/index.ts` | `loadResourcesSeed(path?)`, `buildStudyPlan(id, criteria, resources, now)` |
| CLI-паттерны | `src/cli/evidence.ts`, `src/cli/study.ts` | Проверки существования задачи/компетенции и `projectType === "work"`; ошибки с понятным русским текстом |
| Конфигурация | env + `resolve*` функции | Сервер собирает `ServerConfig` один раз и передаёт явные пути в core |
| Тесты | `tests/*.test.ts`, `tests/fixtures/` | Vitest, временные `APP_DATA_DIR`, фикстуры профиля/цели/задач |

## Паттерны

- Бизнес-логика только в `src/core`; адаптер (`src/cli`, новый `src/server`) вызывает публичные функции через `index.ts`-seam и не лезет во внутренности.
- Загрузчики принимают необязательные пути/`dataDir`; при отсутствии аргумента читают env или корень проекта. В сервере используем явные значения из `ServerConfig` — тесты не меняют глобальный `process.env`.
- Ошибки в core — обычные `Error` с русским текстом; в адаптере проверяем существование сущностей и формируем HTTP-статус/код ошибки до вызова core. Ошибки core с абсолютными путями не должны попадать в HTTP-ответ: обработчик возвращает общий `INTERNAL_ERROR`.
- CLI-команды возвращают JSON (`--json`) или текст; сервер возвращает JSON, а для пакета доказательств дополнительно Markdown по `format=markdown`.
- Тесты — плоские файлы `tests/*.test.ts`, фикстуры в `tests/fixtures/`; для API используем `app.inject()` Fastify без реального порта.

## Риски

- **Версия матрицы из явного пути.** Кэш `MATRIX_VERSION` на импорте игнорирует `APP_MATRIX_PATH`/`ServerConfig.matrixPath`. Mitigation в этой фазе: убрать кэш, передавать `matrixVersion` из `loadMatrixSeed(config.matrixPath)` в матчинг и доказательства; тест с альтернативной матрицей.
- **`taskId` содержит `#`.** Фаза 07 (UI) может передать `taskId` в URL без кодирования, и запрос сломается. Cross-phase, вынесено в `risks.md` R1; в этой фазе API и тесты фиксируют `encodeURIComponent`-совместимый путь (`AB%231001`).
- **Права на volume.** Контейнер работает non-root, поэтому bind-mount с чужим владельцем может быть недоступен на запись. Mitigation: named volume `skill-matrix-data`, заранее созданная и принадлежащая `app` директория `/app/data`, readiness проверяет запись, smoke проверяет импорт и перезапуск с тем же volume. Bind-mount `./data` описан как альтернатива с требованием прав.
- **Публикация порта без авторизации.** Compose публикует порт только на `127.0.0.1` через `HOST_PORT` (по умолчанию 3000); внутренний `PORT=3000` фиксирован. Для доверенного сетевого контура потребуется отдельное решение по доступу — вне scope.
- **Новая runtime-зависимость.** `fastify` добавляется в `dependencies`; других runtime-зависимостей нет. Mitigation: фиксируем `package-lock.json`, образ собирается через `npm ci`.
- **Context7 недоступен.** Детали Fastify 5 не сверялись с Context7; Mitigation: typecheck + интеграционные тесты `inject` + Docker smoke.

## Сверка с risks.md

| R* | Актуален | Релевантен | Можно устранить | Решение | Spec |
|----|----------|------------|-----------------|---------|------|
| R1 — UI может не закодировать `#` в `taskId` | да | нет (UI — фаза 07) | нет в этой фазе | Defer | §2 «Не делаем»; API фиксирует формат пути и тест `AB%231001` |

Новых cross-phase рисков, устраняемых в этой фазе, нет: версия матрицы и права volume закрываются здесь.

## Выводы для spec

- Сервер — отдельный модуль `src/server` с узким `index.ts`-seam; конфиг из env, явные пути в core, без копирования бизнес-логики.
- API покрывает прогресс, критерии, задачи (список/деталь/импорт), детерминированные матчи в обе стороны, план/пакет доказательств, план изучения; health/ready.
- LLM-матчинг через HTTP не входит в фазу, чтобы не дублировать оркестрацию CLI; CLI `--llm` остаётся без изменений.
- В core/матросе убираем кэш `MATRIX_VERSION`: сервер передаёт версию из явно загруженной матрицы, CLI сохраняет прежнее поведение.
- Сборка `dist/`, Fastify 5 как единственная runtime-зависимость, multi-stage Docker, non-root, compose с named volume и портом только на `127.0.0.1`, автоматический smoke-скрипт через compose с удалением и пересозданием контейнера.
- Тесты через `app.inject()` на временных данных и фикстурах, плюс проверка конфига, отказных сценариев readiness/ошибок и Docker smoke.
