# Skill Matrix Assistant (Claude)

Project entry point for the Extra Powers harness.

- Project rules live in `.claude/rules/`.
- Universal standing rules are installed at user level in `~/.claude/rules/extra-powers/`.
- Harness skills and runtime are provided by the machine plugin.
- Recipe map: `.extra-powers/README.md`.

## Project Overview

Личный помощник по матрице компетенций PRG.FRNT: сопоставляет реальные рабочие задачи с критериями компетенций, подсказывает недостающие доказательства и считает прогресс до цели. Засчитываются только рабочие проекты; pet-проекты не принимаются; автоподтверждения нет. Доступен через CLI и HTTP API.

Стек: TypeScript 5.x (strict, ESM) + Node.js 22.12+, CLI-first, JSON-хранилище, Vitest, Fastify-сервер, Docker, React 19 + Vite + Material UI 7 (UI).

## Structure

- `src/core/` — логика 8 блоков (matrix, profile, tasks, matching, evidence, progress, review, llm), без привязки к CLI/HTTP/UI.
- `src/cli/` — тонкий CLI-адаптер.
- `src/server/` — тонкий HTTP-адаптер на Fastify (health/ready, API, ошибки, запуск).
- `web/` — SPA на React 19 + Vite + Material UI 7: hash-маршруты, API-клиент, экраны прогресса/матрицы/задач/компетенции/матчей/пакета; в блоке «Описание» знак `!` показывает human-description подсказку через DeepSeek Harness; светлая/тёмная темы в `web/src/theme.ts` (переключатель в шапке, выбор в `localStorage`), `web/README` нет, правила — здесь и в `README.md`.
- `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.env.example` — контейнер и compose с named volume.
- `matrix.seed.json`, `criteria.seed.json` — канон матрицы и критериев.
- `APP_SCHEME.md` — схема и логика блоков; `SYSTEM_DESIGN.md` — системный дизайн MVP; `README.md` — краткое описание и глоссарий.
- `tools/` — импорт матрицы и генераторы документов.
- `sources/prod/`, `profile.seed.json`, `tasks.seed.json`, `decisions.json`, `submissions.json`, `packs/`, `llm-runs/` — локальные данные, в `.gitignore`.

## Setup / Build & Test

```bash
npm install
npm run dev -- progress
npm run dev -- progress --json
npm run dev -- task import --file <path>
npm run dev -- task list
npm run dev -- match task <taskId> [--llm] [--json]
npm run dev -- match competence <id> [--json]
npm run dev -- plan <competenceId> <taskId> [--json]
npm run dev -- pack <competenceId> <taskId> [--out <path>] [--json]
npm run dev -- study <competenceId> [--json]
npm run dev:server
npm run dev:web
npm run build
npm run build:web
npm run preview:web
npm start
npm run smoke:docker
docker compose up --build -d
npm run typecheck
npm test
```

Локальные seed-файлы: `profile.seed.json` (в `.gitignore`) и `goal.seed.json` в корне проекта; путь профиля/цели можно переопределить через `APP_DATA_DIR`, путь матрицы — через `APP_MATRIX_PATH`, путь критериев — через `APP_CRITERIA_PATH`, путь материалов — через `APP_RESOURCES_PATH`, дату расчёта study — через `APP_NOW`. UI-переменные: `VITE_API_PROXY_TARGET` (по умолчанию `http://127.0.0.1:3000`), `VITE_API_BASE_URL` — только пусто или относительный путь.

Сервер: `src/server` отдаёт `/health`, `/ready`, `/api/progress`, `/api/criteria`, `/api/tasks` (импорт/список/деталь/удаление), `/api/tasks/:taskId/matches`, `/api/competences/:id/matches`, `/api/competences` (полный список актуальных компетенций матрицы), `/api/competences/:id` (агрегированная карточка компетенции из матрицы, критериев и `StudyPlan` без статических материалов), `POST /api/competences/:id/materials/search` (поиск материалов через DeepSeek Harness), `POST /api/competences/:id/description/humanize` (переработка описания через DeepSeek Harness с кэшем в `APP_DATA_DIR/human-descriptions.json`), `/api/tasks/:taskId/competences/:competenceId/plan|pack`, `/api/competences/:id/study`, `POST /api/skill-matrix/matrix/import` (Excel-матрица, сырое бинарное тело); `taskId` с `#` в URL кодируется (`AB%231001`). Удаление задачи: `DELETE /api/tasks/:taskId` (только рабочие задачи; UI — модальное подтверждение в списке и карточке). В UI задачи создаются/обновляются формой «Добавить задачу»/«Редактировать» (поля: номер, проект, название, описание, критерии приёмки, ссылка, артефакты) или JSON-импортом; форма собирает payload в `web/src/utils/taskForm.ts`. Env сервера: `HOST`, `PORT`, `LOG_LEVEL`, `HOST_PORT` (compose), `APP_*`. Контейнер работает non-root, данные — в named volume `skill-matrix-data:/app/data`; `docker compose cp profile.seed.json api:/app/data/profile.seed.json` и так же для `goal.seed.json`.

UI: `web/src/api/urls.ts` — единственное место построения путей с `taskId` (всегда `encodeURIComponent`); `web/src/routing.ts` — hash-маршруты `#/progress`, `#/matrix`, `#/confirmed`, `#/competences/:competenceId`, `#/tasks`, `#/tasks/:encodedTaskId`, `#/tasks/:encodedTaskId/competences/:competenceId`. `npm run typecheck` проверяет и сервер (`tsconfig.json`), и web (`tsconfig.web.json`). Тесты веб-логики — `web/src/__tests__/*.test.ts`. UI-паттерны и microcopy — в `frontend.md` фазы `07-web-ui`.

Глубокий поиск материалов: `src/core/deepseekHarness/index.ts` запускает установленный `DeepSeek Harness` (`dsh --profile headless --json -`, read-only, без approval), разбирает NDJSON/JSON и валидирует 1–3 `http(s)`-материала; `DEEPSEEK_API_KEY` — единая пользовательская переменная окружения Windows для приложения, Kilo и DSH (проектный `.env` — только локальный fallback сервера, системную переменную не перекрывает), при отсутствии — 503 `HARNESS_UNAVAILABLE`. `competenceDetail` больше не отдаёт статические материалы из `resources.seed.json` (seed пока используется legacy `study`/CLI). `DSH_BIN` может переопределить путь к исполняемому `dsh` (не `.cmd`). Скил раздела «Материалы для изучения» — `skills/learning-materials/SKILL.md` (маркер `app_section: "Материалы для изучения"`); `buildMaterialPrompt` читает его и добавляет карточку компетенции в запрос к DSH.

Переработка описания: `src/core/humanDescription/index.ts` читает скил `skills/human-description/SKILL.md` (`app_section: "Описание"`), строит промпт из карточки компетенции, парсит JSON `{ humanDescription }`, кэширует успешный результат в `APP_DATA_DIR/human-descriptions.json` (ключ — SHA-256 от скила и полей; атомарная запись; повреждённый кэш игнорируется), пишет общий лог `harness-runs` через экспортированный `writeHarnessLog`; `DescriptionHint` в `web/src/pages/CompetenceDetailPage.tsx` открывает popover по hover/focus/click, сохраняя секцию «Что требуется» и fallback на исходный текст.

Матрица из Excel: `src/core/matrix/importExcel.ts` разбирает `.xlsx` в канонический seed (без внешних зависимостей), `POST /api/skill-matrix/matrix/import` сохраняет `matrix.seed.json`, сохраняя действующие `thresholds`; в UI — кнопка «Загрузить матрицу (.xlsx)» на экране «Прогресс».

Синхронизация с матрицей компетенций: `src/core/skillMatrix` вызывает `person/get_competences`, `competence/find_by_specialization` и `person/get_levels` с Bearer-токеном Keycloak; `POST /api/skill-matrix/sync` (заголовок `Authorization: Bearer <token>`) обновляет `profile.seed.json`, цель `goal.seed.json` по официальному `planned_name` и сохраняет `profile.official`. UI-вход — `keycloak-js` (`web/src/auth/keycloak.ts`, `useKeycloakAuth`), кнопка «Войти через Keycloak» / «Обновить из матрицы» на экране прогресса. Env: `VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM`, `VITE_KEYCLOAK_CLIENT_ID`, `VITE_KEYCLOAK_REDIRECT_URI`, `SKILL_MATRIX_API_URL`.

Утилиты:

- `node tools/import-matrix.js <file.xlsx|file.json> --out matrix.seed.json --version <label>`
- `node tools/generate_criteria_catalog.js`
- `node tools/generate_smolin_md.js`

## Agent Behavior

- Always: отвечай по-русски; проверяй изменения исполняемыми командами; правки минимальные, по стилю соседних файлов.
- Ask: новые зависимости; изменение контрактов seed-файлов; удаление данных.
- Never: коммитить секреты и персональные данные из `sources/prod/`; засчитывать pet-проекты; менять официальный прогресс без подтверждения проверяющего; править сгенерированные `SMOLIN_COMPETENCIES.md` и `CRITERIA_CATALOG.md` руками вместо seed/генераторов.
