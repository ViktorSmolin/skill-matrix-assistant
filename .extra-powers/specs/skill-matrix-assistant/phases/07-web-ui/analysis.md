# Анализ

## Что уже есть

- Fastify API (`src/server`) отдаёт всё нужное для UI: `GET /api/progress`, `GET /api/tasks`, `GET /api/tasks/:taskId`, `POST /api/tasks/import`, `GET /api/tasks/:taskId/matches`, `GET /api/tasks/:taskId/competences/:competenceId/plan`, `GET .../pack` (`?format=markdown`), `GET /api/competences/:id/study`, `GET /api/criteria`.
- `src/server/routes/*` проверяет `work`-задачи, кодирует/декодирует `taskId` (`AB%231001`), возвращает ошибки в формате `{error:{code,message}}`, импорт маскирует секреты.
- Ядро (`src/core`) и его типы: `ProgressSnapshot`, `TaskCard`, `MatchSuggestion`, `EvidencePlan`, `EvidencePack`, `StudyPlan`, `CriteriaCard`; UI не должен импортировать `src/core` напрямую — только HTTP-контракты.
- В проекте **нет** React/Vite, `web/`, UI-компонентов, дизайн-системы, UI-кита, канонических экранов, Figma-макетов и `_raw`-скриншотов. `package.json` содержит только серверные/CLI-зависимости; `tsconfig.json` настроен на NodeNext и `include: ["src","tests"]`.
- Docker-образ сервера (`Dockerfile`) собирает только `src/` и seed-файлы; UI в него не входит. В `.gitignore` уже исключены `dist/`, `data/` и локальные данные.
- В корневом `index.md` § Фазы строка `07-web-ui` добавлена в ходе планирования; в `roadmap.md`/`status.md` строка уже была.

## Источники контекста

| Источник | Запрос / путь | Заметки |
|----------|---------------|---------|
| Qdrant | `expa-search "design system components theme layout UI patterns React Vite screens"` | Найдены только `.claude/rules/frontend-web.md`, `README.md`, `SYSTEM_DESIGN.md` (упоминание React/Vite), `context.md`; дизайн-системы/кита/канонических экранов нет |
| Qdrant | `expa-search "HTTP API endpoints tasks matches evidence pack progress web UI read API"` | Контракты API: `phases/06-server-docker/architecture.md`, `README.md`, phase `03`; API покрывает задачи, матчи, пакеты, прогресс |
| Files | `src/server/routes/*.ts`, `src/server/errors.ts` | Реальные эндпоинты, формат ошибок, URL-кодирование `taskId` |
| Files | `src/core/profile/progress.ts`, `criteria/index.ts`, `tasks/store.ts`, `matching/engine.ts`, `evidence/index.ts`, `learning/index.ts` | Поля ответов для типов UI |
| Files | `SYSTEM_DESIGN.md` §2 | Плановая папка `web/` для React 19 + Vite |
| Files | `APP_SCHEME.md` §3, §4.4 | Назначение блока 7 «Кабинет: очередь задач, карточки матчей, экспорт пакета» |
| Files | `.claude/rules/frontend-web.md`, `C:\...\expd-plan\references\frontend-ux.md` | Generic-паттерны, states, failure-first, microcopy, UX decisions |
| `_raw` | `_raw/app-scheme.md`, `_raw/system-design.md` | UI-специфичных экранов/скриншотов нет; используем контекст блоков и API |

Context7: инструмент Context7 в сессии отсутствует (`DEGRADED`); версии зависимостей проверены через npm registry (`react@19.3.1`, `react-dom@19.3.1`, `vite@7.3.8` + `@vitejs/plugin-react@5.2.0` — совместимы с Node 22.12+; локально Node 24.7). Решение по Vite/plugin принято без Context7.

Журнал `user-intake.md`: тег `07-web-ui` найден — «UI на React 19 + Vite позже, поверх API»; тезис перенесён в `purpose.md` с маркером `<!-- user-intake-transplant -->`.

## Точки интеграции

| Зона | Путь / модуль | Заметки |
|------|---------------|---------|
| API-контракты | `src/server/routes/*.ts` | `ProgressSnapshot`, `TaskCard`, `MatchSuggestion`, `EvidencePlan/Pack`; `taskId` в пути — `encodeURIComponent` |
| Сборка | `package.json`, `tsconfig.web.json`, `web/vite.config.ts` | Скрипты `dev:web`, `build:web`, `preview:web`; `typecheck` включает web; серверный `build` не ломается |
| Vite proxy | `web/vite.config.ts` | `/api` → `VITE_API_PROXY_TARGET` (по умолчанию `http://127.0.0.1:3000`) для dev и preview |
| Проекты/правила | `CLAUDE.md`, `README.md`, `.claude/rules/project-context.md`, `.claude/rules/frontend-web.md` | Обновить статус стека и команды запуска UI; следовать React/UX правилам |
| R1 | `risks.md` R1 | UI-клиент обязан кодировать `taskId` с `#`; закрывается тестом URL-строителей и ручной проверкой deep link |
| Preview | `.extra-powers/specs/.../phases/07-web-ui/preview/` | Монохромный wireframe ключевого экрана + `wireframe*.css` as-is |

## Паттерны

- Бизнес-логика в `src/core`, адаптеры тонкие; UI общается с API только через `web/src/api`.
- Серверные типы контрактов копируются в `web/src/api/types.ts` (минимальные интерфейсы), без импорта Node-модулей в браузер.
- Hash-роутинг без внешнего роутера: меньше зависимостей, deep link работает в Vite preview/static без rewrite.
- Async-состояния — через один хук с `AbortController`; ошибки — через `ApiError` с русскими сообщениями.
- Тесты веб-логики — Vitest в `web/src/__tests__/` (Node environment): URL-строители и разбор маршрутов; браузерные сценарии — manual в `tests.md`.
- Style: плоский CSS с нейтральной палитрой и системным шрифтом; без Tailwind/shadcn/UI-кита (в проекте их нет).

## Риски

- **R1 (cross-phase):** UI может передать `taskId` с `#` без кодирования → 404/обрезка URL. Mitigate в этой фазе: все пути строятся через `encodeURIComponent` в `api/urls.ts`, маршруты — через `taskHash`/`evidenceHash`; автотесты на `AB#1001` и ручная проверка deep link. См. `risks.md` R1.
- **Vite/React версии:** свежие мажоры (React 19.3, Vite 7) могут иметь несовместимости; Mitigation: зафиксировать `vite@^7.3.8`, `@vitejs/plugin-react@^5.2.0`, `react@^19.3.1`; typecheck + `build:web` + ручной запуск.
- **Proxy/порт API:** UI и API запускаются отдельно; если API не на 3000, нужен `VITE_API_PROXY_TARGET`. Mitigation: значение по умолчанию и документация в README/CLAUDE; ошибка сети показывается понятным сообщением.
- **Двойная отправка/гонки:** import и async-загрузки могут оставить устаревший ответ; Mitigation: disabled submit на время импорта, `AbortController` в `useAsyncResource`.
- **Выбранные UI-паттерны — предположение:** нет Figma/скриншотов; Mitigation: явно указано в `frontend.md` и preview, пользователь может скорректировать до Approved.
- **Верстка на мобильном:** таблицы/длинные ID могут ломать ширину; Mitigation: карточки/переносы, проверка 375px в manual-кейсах.
- **Секреты/персональные данные:** UI показывает данные API; не логировать тела в консоль, не класть токены в URL. Mitigation: API уже маскирует секреты; клиент не пишет payload в console.

## Сверка с risks.md

| R* | Актуален | Релевантен | Можно устранить | Решение | Spec |
|----|----------|------------|-----------------|---------|------|
| R1 — UI может не закодировать `#` в `taskId` | да | да | да | Mitigate | §4–§6: `api/urls.ts` + `routing.ts`, автотесты и manual deep link |

Других open/accepted R* нет.

## Выводы для spec

- Отдельное SPA `web/` на React 19 + Vite 7 + TypeScript strict; plain CSS, hash-роутинг, без новых UI-библиотек.
- Четыре экрана: прогресс, задачи (список + inline-импорт JSON), задача и матчи (ключевой), пакет доказательств; плюс 404.
- API-клиент с `encodeURIComponent` для `taskId`, таймаутом/сетевыми ошибками, типами контрактов; R1 закрывается.
- Preview ключевого экрана создан, polish loop выполнен в браузере; остальные экраны — ASCII в `frontend.md`.
- Проверка: `typecheck` (root + web), `test` (включая web-тесты), `build:web`; ручные браузерные сценарии в `tests.md`.
