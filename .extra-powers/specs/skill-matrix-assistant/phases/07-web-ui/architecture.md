# Архитектура

**Фаза:** `07-web-ui`  
**Spec:** [spec.md](spec.md)

## 1. Обзор

```mermaid
flowchart TD
  Browser["Браузер"] --> App["web/src (React 19 + Vite)"]
  App --> Router["hash-маршруты"]
  App --> Pages["pages/* (прогресс, задачи, матчи, пакет)"]
  Pages --> Hooks["hooks/useAsyncResource"]
  Hooks --> Client["api/client + urls"]
  Client -->|"fetch /api/*"| Proxy["Vite proxy /api"]
  Proxy --> API["Fastify API (127.0.0.1:3000)"]
  API --> Core["src/core"]
```

Фронтенд — отдельное SPA в `web/`, не смешивается с Node-кодом `src/`. Оно не импортирует `src/core` и не содержит бизнес-логики: только вызовы HTTP API, отображение состояний и навигация. В dev/preview Vite проксирует `/api` на Fastify; в production статическая сборка может быть размещена за любым reverse proxy, который проксирует `/api`.

## 2. Дерево файлов

```text
NEW web/index.html
NEW web/vite.config.ts
NEW web/src/vite-env.d.ts
NEW web/src/main.tsx
NEW web/src/App.tsx
NEW web/src/styles.css
NEW web/src/routing.ts
NEW web/src/api/types.ts
NEW web/src/api/urls.ts
NEW web/src/api/client.ts
NEW web/src/api/index.ts
NEW web/src/hooks/useAsyncResource.ts
NEW web/src/hooks/useHashRoute.ts
NEW web/src/components/Layout.tsx
NEW web/src/components/AsyncState.tsx
NEW web/src/components/StatusBadge.tsx
NEW web/src/components/ConfirmDialog.tsx
NEW web/src/pages/ProgressPage.tsx
NEW web/src/pages/TasksPage.tsx
NEW web/src/pages/TaskDetailPage.tsx
NEW web/src/pages/EvidencePackPage.tsx
NEW web/src/pages/NotFoundPage.tsx
NEW web/src/utils/format.ts
NEW web/src/utils/taskForm.ts
NEW web/src/__tests__/taskForm.test.ts
NEW web/src/__tests__/routing.test.ts
NEW web/src/__tests__/urls.test.ts
NEW web/src/__tests__/format.test.ts
NEW web/src/__tests__/client.test.ts
NEW tsconfig.web.json
MODIFIED vitest.config.ts
MODIFIED package.json
MODIFIED package-lock.json
MODIFIED .env.example
MODIFIED README.md
MODIFIED CLAUDE.md
MODIFIED .claude/rules/project-context.md
```

## 3. Поток данных

```mermaid
sequenceDiagram
  participant U as Пользователь
  participant P as TaskDetailPage
  participant C as api/client
  participant V as Vite proxy /api
  participant S as Fastify /api/tasks/:taskId/matches
  U->>P: открыть #/tasks/AB%231001
  P->>C: getTask(taskId), getTaskMatches(taskId)
  C->>C: encodeURIComponent(taskId) → AB%231001
  C->>V: GET /api/tasks/AB%231001/matches
  V->>S: проксирует запрос
  S-->>V: MatchSuggestion[]
  V-->>C: 200 JSON
  C-->>P: TaskCard + MatchSuggestion[]
  P-->>U: карточка задачи, матчи, primary «Открыть пакет доказательств»
```

## 4. Контракты

- **Маршруты (hash):** `#/progress` (по умолчанию), `#/tasks`, `#/tasks/:encodedTaskId`, `#/tasks/:encodedTaskId/competences/:competenceId`; неизвестный маршрут — `NotFoundPage`. `parseHashRoute` декодирует `taskId`, `taskHash`/`evidenceHash` кодируют его через `encodeURIComponent`.
- **API-клиент:** `getProgress()`, `getTasks()`, `getTask(taskId)`, `importTasks(payload)`, `getTaskMatches(taskId)`, `getEvidencePlan(taskId, competenceId)`, `getEvidencePack(taskId, competenceId)`, `getEvidencePackMarkdown(taskId, competenceId)`. Базовый URL — `VITE_API_BASE_URL` (пусто или относительный путь, same-origin; cross-origin вне scope — используется proxy); пути с `taskId` строятся в `api/urls.ts` только через `encodeURIComponent`.
- **Ошибки клиента:** `ApiError` с `status`, `code`, `message`; серверный конверт `{error:{code,message}}` разбирается безопасно; сеть/таймаут (15 с) дают понятные русские сообщения. Ответы не содержат stack trace/путей.
- **`useAsyncResource` (generic):** загрузка с `AbortController`, отмена устаревшего запроса при размонтировании/смене параметров, состояния `loading|success|error`, `reload()`; `AbortError` игнорируется.
- **`useHashRoute`:** подписка на `hashchange`, начальный разбор `window.location.hash`, навигация через обычные ссылки с hash-href без внешнего роутера.
- **Vite config:** `root = web/`, `plugins: [react()]`, `envDir = ..`, proxy target читается через `loadEnv(mode, envDir, '')` из `VITE_API_PROXY_TARGET` (по умолчанию `http://127.0.0.1:3000`); `server.proxy['/api']` и `preview.proxy['/api']`, `build.outDir = ../dist/web`, `emptyOutDir: true`.
- **TypeScript:** `tsconfig.web.json` — `jsx: react-jsx`, `lib: DOM/DOM.Iterable/ES2022`, `moduleResolution: Bundler`, `noEmit`, `strict`, `types: ["vite/client", "node"]`; `web/src/vite-env.d.ts` с тройной ссылкой на типы `vite/client` даёт типы CSS-импортов и `import.meta.env`. Корневой `tsconfig.json` не расширяется веб-файлами. Веб-импорты без `.js`-расширений (Vite/Bundler), серверные — как раньше.
- **Безопасные ссылки:** `safeHttpUrl(url)` в `utils/format.ts` пропускает только `http:`/`https:`; остальные схемы (`javascript:`, `data:` и т.п.) отображаются текстом, не как кликабельная ссылка.
- **Сборка:** `build` остаётся сборкой сервера; `build:web` собирает SPA в `dist/web`; `dev:web`/`preview:web` поднимают Vite dev/preview с proxy. Docker-образ сервера не меняется.
- **Тесты:** Vitest в корне подхватывает `web/src/__tests__/*.test.ts`; `testTimeout` поднят до 45 с из-за параллельного запуска тяжёлых CLI/server-main тестов вместе с веб-тестами.

## 5. Решения из spec

См. [spec.md](spec.md) §4: React 19 + Vite, `web/` отдельно, hash-роутинг, plain CSS, API-клиент с `encodeURIComponent`, четыре экрана + 404, inline-импорт JSON, скачивание/копирование пакета, без новых UI-библиотек и без изменения серверных контрактов.

## 6. Границы модели

Фронтенд рассчитан на локальный запуск в доверенном контуре: без авторизации и без хранения токенов. Он не вызывает LLM и не пишет `packs/` на сервер: Markdown скачивается в браузере. При появлении production-хостинга понадобится reverse proxy или встраивание статики в Fastify; контракты API при этом сохраняются. При появлении дизайн-системы/макета выбранные generic-паттерны и стили заменяются на kit без изменения доменных контрактов.
