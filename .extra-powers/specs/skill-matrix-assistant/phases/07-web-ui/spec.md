# Спецификация

**Статус:** Approved  
<!-- Draft/Approved ≠ lifecycle; динамика — phase status.md -->
**Пакет:** `.extra-powers/specs/skill-matrix-assistant/`

**Стиль:** канон стиля — 08-02 «Стиль spec (фазы)» — [08-02](../../../../wiki/08-02-feature-packages.md).

**Уровень:** фаза — результат (§1), как делать (§4–5), проверка (§6), оценка трудозатрат (§7). Результат целиком — [../../context.md](../../context.md).

Ссылки: [index.md](index.md) · [purpose.md](purpose.md) · [analysis.md](analysis.md) · [architecture.md](architecture.md) · [frontend.md](frontend.md) · [preview/screen-task.html](preview/screen-task.html) · [status.md](status.md)

---

## 1. Результаты

- [x] В проекте есть отдельное SPA `web/` на React 19 + Vite + TypeScript strict; `npm run dev:web` / `npm run preview:web` проксируют `/api` на Fastify, `npm run build:web` собирает статику в `dist/web`.
- [x] Экран «Прогресс» показывает утверждённый/заработанный/следующий/целевой уровни, категории с баллами и порогами, пробелы по кластерам и статусам, очередь следующих действий и алерты.
- [x] Экран «Задачи» показывает рабочие задачи и умеет импортировать JSON (вставка или файл до 1 МиБ) с валидацией, понятными ошибками, итогом импорта и обновлением списка; пустое состояние ведёт к импорту.
- [x] Экран «Задача и матчи» показывает задачу, метки качества, описание, артефакты и матчи с вердиктом/уверенностью/пробелами; primary action ведёт на пакет доказательств, есть состояния загрузки, пустых матчей и ошибки.
- [x] Экран «Пакет доказательств» показывает комментарий к защите, чек-лист, что добрать, файлы/ссылки и детали; скачивает Markdown через API и копирует комментарий; ошибки действий видны рядом с кнопками.
- [x] Все переходы на задачу и пакет, а также запросы к API кодируют `taskId` с `#` (`AB#1001` → `AB%231001`); deep link работает — риск R1 закрыт.
- [x] `npm run typecheck` (сервер + web), `npm test`, `npm run build` и `npm run build:web` проходят; README/CLAUDE обновлены; браузерные сценарии описаны и проверяются вручную.

## 2. Область

### Делаем

- SPA `web/`: React 19, Vite 7, TypeScript strict, функциональные компоненты, плоский CSS.
- Четыре экрана: прогресс, задачи (+ inline-импорт JSON), задача и матчи, пакет доказательств; плюс страница 404.
- Собственный hash-роутер, API-клиент с типами контрактов, `encodeURIComponent` для `taskId`, таймаутом и разбором ошибок; хук асинхронной загрузки с отменой устаревших запросов.
- Состояния загрузки/пустоты/ошибки/успеха, доступность с клавиатуры, адаптивная вёрстка до 375px.
- Тесты веб-логики (маршруты, URL-строители) в Vitest; скрипты `dev:web`, `build:web`, `preview:web`; `tsconfig.web.json`; обновление документации.

### Не делаем

- Справочник всех критериев, планы изучения и обратный поиск «компетенция → задачи» в UI (API остаётся доступен).
- Редактирование/удаление задач, LLM-матчинг, подтверждение компетенций, авторизацию и многопользовательский режим.
- Изменение серверных маршрутов, контрактов API и core-логики.
- Встраивание UI в Docker-образ/nginx и production reverse proxy.
- Тёмную тему, дизайн-систему, Tailwind/shadcn и внешние UI-библиотеки; SSR.

## 3. Ограничения

- **Стек:** Node.js `>=22.12` (требование Vite 7), React `^19.3.1`, React DOM `^19.3.1`, Vite `^7.3.8`, `@vitejs/plugin-react` `^5.2.0`, TypeScript strict (как в проекте), Vitest; без роутер-библиотек, state-менеджеров и UI-китов. React/Vite ставятся в `devDependencies` — они нужны только для сборки SPA и не попадают в runtime-образ сервера.
- **Браузеры и доступность:** современные evergreen-браузеры; нативные `button`/`a`/`label`, видимый focus, `aria-live` для ошибок/статусов, адаптив от 375px без горизонтальной прокрутки страницы.
- **API:** только существующие эндпоинты; `VITE_API_BASE_URL` — пусто или относительный путь (same-origin; cross-origin вне scope, для локального запуска используется proxy), proxy target `VITE_API_PROXY_TARGET` (по умолчанию `http://127.0.0.1:3000`). Секреты не хранятся в UI и не логируются; payload импорта не выводится в console.
- **Безопасность:** без `dangerouslySetInnerHTML`; кликабельны только ссылки со схемой `http:`/`https:` (остальные — текстом); внешние ссылки с `rel="noopener noreferrer"`; никаких токенов/персональных данных в localStorage.
- **Совместимость:** серверный `npm run build` и Docker-образ не меняются; существующие CLI/API-тесты остаются зелёными; корневой `typecheck` включает веб-проект.
- **Производительность:** запросы только на активном экране; отмена устаревших запросов; сборка Vite без тяжёлых зависимостей.

## 4. Решения

| Решение | Выбор | Почему |
|---------|-------|--------|
| UI-стек | React 19 + Vite 7 + `@vitejs/plugin-react` 5, плоский CSS; React/Vite в `devDependencies` | Зафиксировано в стеке; в проекте нет дизайн-системы/кита, generic baseline; runtime-образ сервера не меняется |
| Расположение | Отдельная папка `web/`, `tsconfig.web.json`, `vite-env.d.ts`, скрипты `dev:web`/`build:web`/`preview:web` | Не смешивать Node-код и браузерный; серверный `build` и Docker не ломаются; типы Vite/CSS и `import.meta.env` доступны typecheck |
| Env и proxy | `loadEnv` в `vite.config.ts` читает `VITE_API_PROXY_TARGET` из корневого `.env`; `VITE_API_BASE_URL` — только пусто/относительный путь | Значение из корневого `.env` реально работает; без CORS-изменений на сервере (cross-origin вне scope) |
| Роутинг | Собственный hash-роутер (`#/progress`, `#/tasks/:id`, `#/tasks/:id/competences/:cid`) | Без новой зависимости; deep link работает в Vite preview/static без rewrite |
| API-клиент | `api/urls.ts` + `api/client.ts` + `api/types.ts`; `fetch`, таймаут 15 с, `ApiError` | Тонкий слой без дублирования логики; R1 закрывается `encodeURIComponent` |
| Состояние | `useAsyncResource` с `AbortController` и `reload()`; без state-библиотеки | Достаточно для 4 экранов; защита от гонок и размонтирования |
| Экраны | Прогресс, Задачи (+ inline-импорт), Задача и матчи (ключевой), Пакет доказательств, 404 | Покрывают gate фазы (задачи, матчи, пакеты, прогресс) без расползания scope |
| Импорт задач | Inline-раскрывающаяся панель: textarea или `.json`-файл ≤ 1 МиБ; клиентский разбор JSON; `POST /api/tasks/import`; итог и обновление списка | Один ввод, не блокирует список; ошибки inline; серверная маскировка секретов сохраняется |
| Пакет доказательств | Отдельная страница; Markdown запрашивается по кнопке и скачивается в браузере; комментарий копируется в буфер | Сервер не пишет файлы; пользователь получает готовый артефакт |
| Ссылки из данных | `safeHttpUrl` пропускает только `http:`/`https:`; иные схемы показываются текстом | Защита от `javascript:`/`data:` в импортированных задачах и ссылках пакета |
| UI-паттерны | Generic-паттерны из `frontend-ux.md`; выбранная компоновка — **предположение** (нет Figma/скриншотов) | В проекте нет DS/макетов; паттерны явно помечены и проверяются preview |
| Тестирование | Vitest для `routing.ts` и `api/urls.ts`; `typecheck`+`build:web`; браузерные сценарии — manual в `tests.md` | Автоматизируем хрупкую логику URL/маршрутов; UI-поведение проверяется в браузере |

## 5. Задачи

- [x] Обновить `package.json`/`package-lock.json`: добавить `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `@types/react`, `@types/react-dom` в `devDependencies`; скрипты `dev:web`, `build:web`, `preview:web`; `typecheck` → `tsc --noEmit && tsc -p tsconfig.web.json --noEmit`; серверный `build` не менять. Создать `tsconfig.web.json` (`jsx: react-jsx`, DOM-библиотеки, `moduleResolution: Bundler`, `noEmit`, `strict`, `types: ["vite/client", "node"]`, `include: ["web/src", "web/vite.config.ts"]`) и `web/src/vite-env.d.ts` с `/// <reference types="vite/client" />`.
- [x] Создать `web/index.html` (root, заголовок «Skill Matrix Assistant», подключение `src/main.tsx`) и `web/vite.config.ts` (root `web/`, `react()`, `envDir = ..`, `loadEnv(mode, envDir, '')` для `VITE_API_PROXY_TARGET`, proxy `/api` для `server` и `preview`, `build.outDir = ../dist/web`, `emptyOutDir: true`).
- [x] Создать `web/src/api/types.ts` (минимальные интерфейсы `ProgressSnapshot`, `TaskCard`, `MatchSuggestion`, `EvidencePlan`, `EvidencePack`, `ImportSummary`, `ApiErrorPayload` по контрактам API) и `web/src/api/urls.ts` (`taskPath`, `taskMatchesPath`, `planPath`, `packPath`, `packMarkdownPath` — все с `encodeURIComponent(taskId)`).
- [x] Создать `web/src/api/client.ts` и `web/src/api/index.ts`: `ApiError`, таймаут 15 с, разбор конверта ошибки, сетевые/таймаут-сообщения; `VITE_API_BASE_URL` только пусто/относительный путь; `getProgress`, `getTasks`, `getTask`, `importTasks`, `getTaskMatches`, `getEvidencePlan`, `getEvidencePack`, `getEvidencePackMarkdown`; принимать `AbortSignal`.
- [x] Создать `web/src/routing.ts`: `parseHashRoute`, `taskHash`, `evidenceHash`, `defaultHash`; корректное декодирование/кодирование `taskId`, неизвестный маршрут → `not_found`.
- [x] Создать `web/src/hooks/useAsyncResource.ts` (loading/success/error, `AbortController`, `reload`, игнор `AbortError`) и `web/src/hooks/useHashRoute.ts` (подписка на `hashchange`).
- [x] Создать `web/src/main.tsx`, `web/src/App.tsx`, `web/src/components/Layout.tsx`, `web/src/components/AsyncState.tsx`, `web/src/components/StatusBadge.tsx`, `web/src/utils/format.ts` (формат дат, уверенности, вердиктов, процентов, `safeHttpUrl` для `http:`/`https:`) и `web/src/styles.css` (нейтральная адаптивная тема, focus, состояния, 375px).
- [x] Создать `web/src/pages/ProgressPage.tsx`: уровни/цели (включая следующий уровень), алерты, категории с прогресс-барами и порогами, пробелы по кластерам/статусам, следующие действия (топ-10 с пометкой общего числа), primary «Открыть задачи»; loading/error/empty.
- [x] Создать `web/src/pages/TasksPage.tsx`: список рабочих задач (таблица/карточки, ссылка на задачу), primary «Импортировать задачи», inline-форма с textarea/файлом ≤ 1 МиБ, клиентский разбор JSON, ошибки inline, disabled submit, итог `imported/updated/rejected` с причинами, перезагрузка списка; empty/error/loading.
- [x] Создать `web/src/pages/TaskDetailPage.tsx`: загрузка задачи и матчей, заголовок/крошки/метки/описание/AC/артефакты (ссылки только через `safeHttpUrl`), карточки матчей с вердиктом/уверенностью/пробелами/цитатами, primary «Открыть пакет доказательств» у лучшего матча, secondary у остальных; empty matches/error/loading с «Повторить».
- [x] Создать `web/src/pages/EvidencePackPage.tsx`: загрузка плана и пакета, комментарий, чек-лист, что добрать, файлы/ссылки (только `safeHttpUrl`), детали (вопросы/история/источник); «Скачать Markdown» (`pack?format=markdown`, файл `pack-<taskId>-<id>.md`), «Скопировать комментарий» с обратной связью, ошибки действий и загрузки с «Повторить»; `NotFoundPage.tsx` и обработка 404.
- [x] Создать тесты `web/src/__tests__/urls.test.ts` (все 5 строителей с `AB#1001` содержат `AB%231001` и не содержат сырого `#`; `packMarkdownPath` добавляет `format=markdown`), `web/src/__tests__/routing.test.ts` (roundtrip `taskHash`/`parseHashRoute` для `AB#1001`, evidence-маршрут, default, неизвестный/битый hash) и `web/src/__tests__/format.test.ts` (`safeHttpUrl`: `http`/`https` проходят, `javascript:`/`data:` — нет).
- [x] Обновить `.env.example` (`VITE_API_PROXY_TARGET`, `VITE_API_BASE_URL` с комментарием про same-origin), `README.md` (Node >=22.12, запуск `dev:server` + `dev:web`, адрес, `build:web`/`preview:web`, сценарии), `CLAUDE.md` и `.claude/rules/project-context.md` (стек/структура/команды/URL-кодирование `taskId`).

## 6. Проверка

```bash
npm run typecheck
npm test -- web/src/__tests__/urls.test.ts web/src/__tests__/routing.test.ts web/src/__tests__/format.test.ts
npm test
npm run build
npm run build:web
```

**Подготовка данных для ручных проверок:** скопировать `tests/fixtures/profile.seed.json`, `goal.seed.json`, `tasks.seed.json` во временный каталог и запустить API с `APP_DATA_DIR=<этот каталог>`; для проверки пустого списка/импорта использовать копию без `tasks.seed.json`. UI запускается с `VITE_API_PROXY_TARGET=http://127.0.0.1:3000` (значение по умолчанию).

### Критерии приёмки

- [x] [auto] `npm run typecheck` — exit 0 (корневой TypeScript и `tsconfig.web.json`).
- [x] [auto] `npm test -- web/src/__tests__/urls.test.ts web/src/__tests__/routing.test.ts web/src/__tests__/format.test.ts` — exit 0 (до реализации команда падает: файлов тестов нет); `urls.test.ts` проверяет все 5 строителей: `taskPath`, `taskMatchesPath`, `planPath`, `packPath`, `packMarkdownPath` с `AB#1001` содержат `AB%231001`, не содержат сырого `AB#1001`; `packMarkdownPath` добавляет `format=markdown`; `routing.test.ts` проверяет roundtrip `taskHash('AB#1001')` → `parseHashRoute` с `taskId='AB#1001'`, evidence-маршрут, default на пустом hash и `not_found` для неизвестного/битого hash; `format.test.ts` проверяет, что `safeHttpUrl` пропускает `https://`/`http://` и отклоняет `javascript:`/`data:`.
- [x] [auto] `npm test` — все тесты зелёные (сервер + web).
- [x] [auto] `npm run build:web` — exit 0; в `dist/web/index.html` есть `id="root"` и подключён собранный JS-ассет, а не исходный `src/main.tsx`.
- [x] [auto] `npm run build` — exit 0 (серверная сборка и Docker-контекст не сломаны; runtime-зависимости сервера не изменились).
- [ ] [manual] С подготовленным `APP_DATA_DIR` запустить API (`npm run dev:server`) и UI (`npm run dev:web`), открыть `http://localhost:5173`: экран «Прогресс» показывает уровни (включая следующий), категории с баллами/порогами, пробелы и следующие действия; в консоли браузера нет ошибок; «Открыть задачи» ведёт на список задач. Затем выполнить `npm run build:web && npm run preview:web`, открыть `http://localhost:4173` и убедиться, что те же данные загружаются через proxy.
- [ ] [manual] На экране «Задачи» при пустом списке (копия данных без `tasks.seed.json`) видно пустое состояние; импорт валидного JSON из `tests/fixtures/tasks.seed.json` показывает итог `imported/updated/rejected` (2 рабочие, 1 pet отклонена) и добавляет рабочие задачи в список; невалидный JSON даёт inline-ошибку и не отправляет запрос; файл больше 1 МиБ отклоняется с понятным текстом; повторный клик во время импорта не создаёт второй запрос.
- [ ] [manual] Переход по deep link `#/tasks/AB%231001` открывает задачу `AB#1001` и показывает матчи (R1); primary «Открыть пакет доказательств» открывает пакет; задача без матчей (например, добавленная пустая рабочая задача) показывает пустое состояние «Подходящих компетенций не найдено».
- [ ] [manual] На экране «Пакет доказательств» видны комментарий, чек-лист, пробелы, файлы/ссылки; «Скачать Markdown» скачивает файл `pack-*.md` с содержимым пакета; «Скопировать комментарий» показывает «Скопировано»; при остановленном API экраны показывают ошибку сети с кнопкой «Повторить»; несуществующий пакет показывает ошибку с возвратом к задаче.
- [ ] [manual] На ширине 375px навигация, формы, карточки матчей и пакет остаются читаемыми и управляемыми, горизонтальной прокрутки страницы нет.

## 7. Оценка трудозатрат

- **Ручная разработка (оценка), часы:** 20
- **Кто оценивал:** агент (plan-phase)

---

## Дополнения

| Файл | Нужен | Статус |
|------|-------|--------|
| [questions.md](questions.md) | нет | — |
| [architecture.md](architecture.md) | да | создан |
| [frontend.md](frontend.md) | да | создан |
| [review.md](review.md) | после review | — |

Канон: `.extra-powers/specs/_template/_supplements/`
