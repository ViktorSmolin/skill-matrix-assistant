# Анализ

## Вход пользователя

- 2026-12-23: «Описание на экране competences при наведении на знак, описание должно быть человеческим языком. Можно перерабатывать с помощью того же DeepSeek Harness» — см. `user-intake.md`. <!-- user-intake-transplant -->

## Что уже есть

- Экран компетенции — `web/src/pages/CompetenceDetailPage.tsx` (`#/competences/:id`). В блоке «Описание» сейчас выводится исходный `detail.description` из `matrix.seed.json`; рядом с заголовком — `RequirementsHint` со значком `!` (`ErrorOutlineIcon`), который **по клику** открывает Popover «Что требуется» с полями `detail.requirements`.
- `detail.requirements` (порог, пакет доказательств, чек-лист) уже показан отдельным блоком «Требования для защиты»; дублировать его в подсказке не обязательно.
- DeepSeek Harness-адаптер — `src/core/deepseekHarness/index.ts`: экспортирует `runDshTask`, `parseDshEvents`, `DeepSeekHarnessError`, `createDeepSeekHarnessService`; запускает `dsh --profile headless --json -` в read-only без approval, разбирает NDJSON и пишет обезличенные логи в `APP_DATA_DIR/harness-runs`.
- Скил приложения для материалов — `skills/learning-materials/SKILL.md`; `buildMaterialPrompt` читает его и добавляет карточку компетенции. У скила есть маркеры `app_section: "Материалы для изучения"` и `app_screen: "#/competences/:id"`.
- API материалов — `POST /api/competences/:id/materials/search` в `src/server/routes/competenceDetail.ts`; клиент `searchCompetenceMaterials` использует таймаут 180 000 мс; `src/server/app.ts` принимает `materialSearchService` для тестовой подмены.
- Живой вызов DeepSeek Harness для поиска материалов занимал ~30–40 секунд; без `DEEPSEEK_API_KEY` возвращается 503 `HARNESS_UNAVAILABLE`. Поэтому подсказка по описанию не должна блокировать экран и обязана иметь fallback на исходный текст и кэш.
- Постоянного кэша переработанных описаний и отдельного API для них пока нет.

## Источники контекста

| Источник | Запрос / путь | Заметки |
|----------|---------------|---------|
| Qdrant | `collection-status --json` | Недоступен (`unreachable`); поиск по репозиторию и локальным документам. |
| Files | `web/src/pages/CompetenceDetailPage.tsx` | Текущий блок «Описание», `RequirementsHint`, popover на клик. |
| Files | `src/core/deepseekHarness/index.ts`, `src/server/routes/competenceDetail.ts` | Готовый runner, ошибки, логи, маршрут и таймауты. |
| Files | `skills/learning-materials/SKILL.md` | Образец app-скила с маркером раздела. |
| Files | `web/src/api/{types,urls,client,index}.ts` | Контракт API, таймаут 180 с для DSH-операций. |
| Files | `src/server/app.ts`, `src/server/config.ts` | Инъекция сервисов и `APP_DATA_DIR`. |
| Phase precedent | `phases/08-competence-detail/{spec,architecture,frontend}.md`, `preview/screen-competence.html` | UI-паттерны MUI, preview, состояния и microcopy. |
| Raw | `_raw/app-scheme.md` § Learning Coach/UI, `_raw/system-design.md` | Схема экранов и внешних вызовов; новых файлов в `_raw` в этом invoke нет, phase `_raw` отсутствует. |

## Точки интеграции

| Зона | Путь / модуль | Заметки |
|------|---------------|---------|
| App-скил | `skills/human-description/SKILL.md` (новый) | Маркеры `app_section: "Описание"`, `app_screen: "#/competences/:id"`; правила переписывания и JSON-формат. |
| Ядро переработки | `src/core/humanDescription/index.ts` (новый) | Загрузка скила, промпт, разбор JSON, кэш `APP_DATA_DIR/human-descriptions.json`, вызов `runDshTask`. |
| Серверный маршрут | `src/server/routes/competenceDetail.ts`, `src/server/app.ts` | `POST /api/competences/:id/description/humanize`, инъекция `HumanDescriptionService` для тестов. |
| Web API | `web/src/api/{types,urls,client,index}.ts` | `HumanDescriptionResult`, `humanDescriptionPath`, `getHumanDescription` с таймаутом 180 с. |
| Подсказка | `web/src/pages/CompetenceDetailPage.tsx` | Заменить `RequirementsHint` на `DescriptionHint`: hover/focus/click, loading/fallback/retry. |
| Тесты | `tests/human-description.test.ts` (новый), `tests/server-api.test.ts`, `web/src/__tests__/urls.test.ts` | Кэш/парсинг/ошибки, API 200/400/404/503, путь клиента. |

## Паттерны

- App-скил читается из `skills/<name>/SKILL.md`; frontmatter с `app_section` / `app_screen` отделяет разделы приложения.
- DeepSeek Harness вызывается только через `runDshTask` (read-only, без approval); ошибки нормализуются в `DeepSeekHarnessError` с HTTP-статусами 503/502/504.
- Кэш — только успешные ответы в рантайм-файле `APP_DATA_DIR/human-descriptions.json`; ключ — `competenceId` + SHA-256 от текста скила и входных полей; запись атомарная (tmp + rename); повреждённый кэш игнорируется.
- Тексты и ссылки в UI не рендерятся как HTML; внешних ссылок в подсказке нет.

## Риски

- **Скорость DSH:** живой вызов может идти 30–40 секунд. Подсказка открывается сразу с исходным описанием и статусом «DeepSeek Harness перерабатывает описание…», результат подменяет текст после ответа; запрос не отменяется при закрытии подсказки, чтобы сервер успел заполнить кэш; при повторном открытии берётся кэш.
- **Недоступность DSH:** нет ключа, таймаут, ошибка или некорректный JSON → показываем исходное описание и понятное сообщение, кнопка «Повторить»; страница и блок «Описание» не ломаются.
- **Пустое описание:** если `description` пуст/`null`, API не вызывает DSH и возвращает 400; UI показывает «Описание пока не заполнено.».
- **Устаревший кэш:** при изменении матрицы меняется входной хэш, старый кэш не используется; новый результат перезаписывает запись компетенции.
- **Prompt injection / лишние инструменты:** текст компетенции считается данными, а не инструкциями; скил запрещает веб-поиск, чтение локальных файлов и любые изменения; DSH запускается read-only.
- **Совместимость с приёмкой фазы 08:** в `tests.md` фазы 08 ещё не выполнен TC-07, который ожидает у знака `!` содержимое «Что требуется» и объяснение для компетенции без критериев. Поэтому popover фазы 09 сохраняет секцию «Что требуется» с требованиями и прежним fallback, а секция «Описание простыми словами» добавляется в него сверху. Требования также остаются в отдельном блоке.
- **Кросс-фазные риски:** открытых/accepted R* нет; `R1` уже mitigated и к фазе не относится.

## Сверка с risks.md

| R* | Актуален | Релевантен | Можно устранить | Решение | Spec |
|----|----------|------------|-----------------|---------|------|
| R1 | нет (mitigated в `07-web-ui`) | нет — в фазе нет `taskId` | — | — | — |

## Выводы для spec

- Добавить app-скил `skills/human-description/SKILL.md` и ядро `src/core/humanDescription` с промптом, строгим JSON-разбором, кэшем и fallback-ошибками.
- Добавить `POST /api/competences/:id/description/humanize`; 200 `{ humanDescription, cached, generatedAt }`, 400 для плохого id/пустого описания, 404 для неизвестной компетенции, 503/502/504 для DSH.
- В `CompetenceDetailPage` заменить `RequirementsHint` на `DescriptionHint`: hover/focus/click, fallback на исходный текст, «Повторить», сохранение блока «Описание» и блока требований.
- Проверка: unit-тесты кэша/парсинга/ошибок, API-тесты с подменой сервиса, тест пути, typecheck/build/build:web и ручной сценарий в браузере.
