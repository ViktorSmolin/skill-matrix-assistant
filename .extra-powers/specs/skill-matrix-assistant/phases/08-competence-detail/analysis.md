# Анализ

## Вход пользователя

- 2026-12-20: «При нажатии на компетенцию из „Компетенции на изучении“ (стрелка с переходом) открывается экран этой компетенции: требования для защиты, описание, ККО, полезные ресурсы, индикатор, кому можно сдать, с материалом для изучения в отдельной колонке» — см. `user-intake.md`. <!-- user-intake-transplant -->

## Что уже есть

- На экране «Прогресс» (`web/src/pages/ProgressPage.tsx`) список «Компетенции на изучении» выводит официальные `studying`-записи из `GET /api/progress`: `competenceId`, `name`, `category`, `cluster`, `knowledge`, `date`. Карточки не кликабельны.
- Матрица (`matrix.seed.json`, `src/core/matrix/index.ts`, тип `MatrixCompetence`) содержит для всех 101 компетенции поля `description`, `controlEvaluationTools`, `usefulResources`, `indicator`, `levels`, `cluster`, `category`. Фактически в текущих данных `usefulResources` равен `null` у всех 101 компетенции (и у 18 карточек критериев в `criteria.seed.json`); это нормальное пустое поле, для которого нужна явная заглушка.
- Карточки критериев (`criteria.seed.json`, `src/core/criteria/index.ts`) заполнены для 18 приоритетных компетенций, в том числе для всех 4 текущих `studying` (`8374`, `8375`, `8377`, `8379`). В JSON есть `approver`, `status.approver`, `criteria.threshold`, `criteria.evidencePackage`, `criteria.taskChecklist`, `criteria.questionsForApprover`; тип `CriteriaCard` сейчас не описывает `approver` и `status`.
- `GET /api/competences/:id/study` (`src/core/learning/index.ts`) возвращает `StudyPlan`: понятия, до 3 свежих материалов из `resources.seed.json`, практику и самопроверку. Для компетенции без карточки критериев этот маршрут отдаёт 404.
- Маршруты UI: `web/src/routing.ts` (`#/progress`, `#/confirmed`, `#/tasks`, `#/tasks/:taskId`, `#/tasks/:taskId/competences/:id`), выбор экрана в `web/src/App.tsx`, активная навигация в `web/src/components/Layout.tsx`.
- Общие UI-компоненты и тема: Material UI 7, `web/src/theme.ts`, `web/src/components/AsyncState.tsx`, `web/src/components/Layout.tsx`; безопасные ссылки — `safeHttpUrl` в `web/src/utils/format.ts`; API-клиент — `web/src/api/client.ts`, `web/src/api/urls.ts`.

## Источники контекста

| Источник | Запрос / путь | Заметки |
|----------|---------------|---------|
| Qdrant | `collection-status --json` | Недоступен (`unreachable`, Docker/Qdrant не запущены); поиск по репозиторию и seed-файлам, решения без Qdrant. |
| Files | `web/src/pages/ProgressPage.tsx`, `web/src/pages/ConfirmedPage.tsx`, `web/src/pages/EvidencePackPage.tsx` | Текущие MUI-паттерны списков, заголовков и detail-экрана. |
| Files | `src/core/criteria/index.ts`, `criteria.seed.json` | Структура критериев и `approver`; 18 карточек. |
| Files | `src/core/matrix/index.ts`, `matrix.seed.json` | Поля матрицы для описания, ККО, ресурсов, индикатора. |
| Files | `src/core/learning/index.ts`, `resources.seed.json` | `StudyPlan` и материалы; 2 свежих ресурса на каждую из 4 изучаемых компетенций. |
| Files | `src/server/routes/learning.ts`, `src/server/routes/criteria.ts`, `src/server/app.ts` | Регистрация маршрутов `/api/competences/:id/study`, `/api/criteria/:id`. |
| Files | `web/src/routing.ts`, `web/src/App.tsx`, `web/src/api/*` | Как добавить hash-маршрут, API-клиент и тип ответа. |
| Raw | `_raw/app-scheme.md` § 9.5, `_raw/criteria-catalog.md` | Learning Coach `StudyPlan`; формат полей карточки критериев. |
| Raw | `_raw/system-design.md` | Границы UI/API и работа с seed-файлами. |
| Phase precedent | `phases/07-web-ui/{spec,architecture,frontend}.md`, `preview/screen-task.html` | MUI-экраны, `useAsyncResource`, ASCII + wireframe preview. |

## Точки интеграции

| Зона | Путь / модуль | Заметки |
|------|---------------|---------|
| Ядро детали компетенции | `src/core/competenceDetail/index.ts` (новый) | Собирает поля матрицы, требования (`threshold`, `evidencePackage`, `taskChecklist`) и проверяющего из критериев и `StudyPlan` с детерминированным `now`; возвращает `null`, если id нет в матрице. |
| Типы критериев | `src/core/criteria/index.ts` | Добавить optional `approver` и `status` для чтения проверяющего. |
| Серверный маршрут | `src/server/routes/competenceDetail.ts` (новый), `src/server/app.ts` | `GET /api/competences/:id`: 400 на плохой id, 404 если компетенции нет в матрице. |
| API-клиент | `web/src/api/urls.ts`, `types.ts`, `client.ts`, `index.ts` | `competencePath`, `getCompetenceDetail`, тип `CompetenceDetail` / `StudyPlan`. |
| Hash-маршрут | `web/src/routing.ts` | `#/competences/:competenceId`, `competenceHash(id)`, валидация положительного целого. |
| Список изучаемых | `web/src/pages/ProgressPage.tsx` | Карточка-ссылка со стрелкой `→` и доступным именем. |
| Экран компетенции | `web/src/pages/CompetenceDetailPage.tsx` (новый), `web/src/App.tsx`, `web/src/components/Layout.tsx` | Двухколоночный экран; «Прогресс» остаётся активным разделом. |
| Тесты | `tests/competence-detail.test.ts` (новый), `tests/server-api.test.ts`, `web/src/__tests__/routing.test.ts`, `urls.test.ts` | Маппинг, fallback, 200/400/404, маршрут и путь. |

## Паттерны

- Detail-экран с двумя колонками на MUI: `Paper variant="outlined"`, `Stack`, `Typography`, `Card`, `Chip`; состояния — `EmptyState` / `ErrorState` / `LoadingState`.
- `useAsyncResource` с `AbortController` и `reload()` для загрузки detail-экрана.
- Внешние ссылки — только `http(s)` через `safeHttpUrl`, открытие в новой вкладке с `rel="noopener noreferrer"`.
- Клиентские пути с числовым id проверяются в `urls.ts` и `routing.ts`; некорректный id даёт `not_found`.

## Риски

- **Неполные данные критериев:** `criteria.seed.json` покрывает 18 из 101 компетенций. Если открыть компетенцию без карточки критериев, поля требований, проверяющего и `StudyPlan` отсутствуют; экран обязан показать доступные поля матрицы и явный текст-заглушку, а не падать.
- **Пустые поля матрицы:** `usefulResources` сейчас `null` у всех 101 компетенции; `description`, `controlEvaluationTools`, `indicator` могут быть пустыми в будущих матрицах. Все пустые поля показываются как `—` (или «Не указаны»), без пустых блоков.
- **Пустые или устаревшие материалы:** `buildStudyPlan` может вернуть пустой список ресурсов. Правая колонка должна показывать «Материалы для изучения пока не добавлены», сохраняя практику/самопроверку, если они есть.
- **Безопасность ссылок:** значение из `resources.seed.json`/матрицы может быть не http(s); ссылку рендерим только после `safeHttpUrl`, иначе текстом.
- **Маршруты:** новый `/api/competences/:id` не должен перехватывать `/api/competences/:id/study` и `/api/competences/:id/matches`; Fastify различает точный путь и вложенные, проверить тестом.
- **Детерминизм времени:** `buildStudyPlan` фильтрует материалы по TTL; серверный `config.now` уже поддерживается, ядро детали должно принимать `now` и тесты должны фиксировать дату, иначе успешный кейс с материалами станет нестабильным после истечения TTL.
- **Кросс-фазные риски:** см. `../../risks.md` (R1).

## Сверка с risks.md

| R* | Актуален | Релевантен | Можно устранить | Решение | Spec |
|----|----------|------------|-----------------|---------|------|
| R1 | нет (mitigated в `07-web-ui`) | нет — в фазе нет `taskId` | — | — | — |

Нет open/accepted R*; R1 уже закрыт мерами фазы 07 и к этой фазе не относится.

## Выводы для spec

- Добавить один агрегирующий read-only endpoint `GET /api/competences/:id` и ядро `buildCompetenceDetail` с `now`, переиспользующее `buildStudyPlan`; требования — `threshold`, `evidencePackage`, `taskChecklist`, без дублирования `questionsForApprover` (они уже в `StudyPlan.selfCheck`).
- Оставить `GET /api/competences/:id/study` без изменений контракта.
- На «Прогрессе» сделать карточки изучаемых компетенций ссылками со стрелкой на `#/competences/:id`.
- Новый экран: слева требования к защите и поля матрицы + проверяющий, справа материалы для изучения; при отсутствии данных — явные заглушки (`—`, «Не указано», «Материалы для изучения пока не добавлены»).
- Корневые вопросы 6–7 закрываются дефолтами этой фазы (только доступные поля матрицы + заглушки; материалы из существующего `StudyPlan`/`resources.seed.json`), не блокируют spec.
- Проверка: unit-тесты маппинга/fallback с фиксированным `now`, API 200/400/404, маршрут/путь, полный `npm test`, `npm run build`, `npm run build:web`, typecheck и ручной сценарий в браузере.
