# Архитектура

**Фаза:** `08-competence-detail`  
**Spec:** [spec.md](spec.md)

## 1. Обзор

```mermaid
flowchart TD
  Browser["Браузер: React 19 + MUI 7"] --> Route["hash-маршрут #/competences/:id"]
  Route --> Page["CompetenceDetailPage"]
  Page --> Client["web/src/api/client.ts"]
  Client -->|"GET /api/competences/:id"| API["Fastify: competenceDetail route"]
  API --> Core["src/core/competenceDetail"]
  Core --> Matrix["matrix.seed.json (поля компетенции)"]
  Core --> Criteria["criteria.seed.json (требования, проверяющий)"]
  Core --> Learning["src/core/learning buildStudyPlan + resources.seed.json"]
  Page --> Progress["ProgressPage: карточка изучаемой компетенции → ссылка"]
```

Новый экран — тонкий read-only адаптер поверх одного агрегирующего API-ответа. Ядро `competenceDetail` переиспользует существующие загрузчики матрицы, критериев и `buildStudyPlan`; новых хранилищ и внешних вызовов нет.

## 2. Дерево файлов

```text
NEW src/core/competenceDetail/index.ts
MODIFIED src/core/criteria/index.ts
NEW src/server/routes/competenceDetail.ts
MODIFIED src/server/app.ts
NEW tests/competence-detail.test.ts
MODIFIED tests/server-api.test.ts
MODIFIED web/src/api/urls.ts
MODIFIED web/src/api/types.ts
MODIFIED web/src/api/client.ts
MODIFIED web/src/api/index.ts
MODIFIED web/src/routing.ts
MODIFIED web/src/pages/ProgressPage.tsx
NEW web/src/pages/CompetenceDetailPage.tsx
MODIFIED web/src/App.tsx
MODIFIED web/src/components/Layout.tsx
MODIFIED web/src/components/AsyncState.tsx
MODIFIED web/src/__tests__/routing.test.ts
MODIFIED web/src/__tests__/urls.test.ts
MODIFIED README.md
MODIFIED CLAUDE.md
```

## 3. Поток данных

```mermaid
sequenceDiagram
  participant U as Пользователь
  participant P as ProgressPage
  participant D as CompetenceDetailPage
  participant C as web/api/client
  participant A as Fastify GET /api/competences/:id
  participant K as core/competenceDetail
  U->>P: клик по карточке «Компетенции на изучении»
  P->>D: переход #/competences/8375
  D->>C: getCompetenceDetail(8375)
  C->>A: GET /api/competences/8375
  A->>K: buildCompetenceDetail(8375, matrix, criteria, resources, now)
  K-->>A: details | null
  A-->>C: 200 JSON (или 404 NOT_FOUND)
  C-->>D: CompetenceDetail
  D-->>U: две колонки: требования/поля матрицы + материалы для изучения
```

### Контракт `GET /api/competences/:id`

- Успех `200`: `{ id, name, category, cluster, description, controlEvaluationTools, usefulResources, indicator, requirements, approver, studyPlan }`.
- `requirements`: `null`, если карточки критериев нет; иначе `{ threshold, evidencePackage, taskChecklist }` — `questionsForApprover` не дублируем, они уже приходят в `studyPlan.selfCheck`.
- `approver`: `criteria.approver` или `criteria.status.approver`, иначе `null`.
- `studyPlan`: результат `buildStudyPlan` с `now` из `ServerConfig.now`/аргумента, если карточка критериев есть; иначе `null`. Пустой `resources` внутри плана — валидное состояние. `studyPlan.concepts` в UI отдельно не дублируется: чек-лист уже показан в требованиях; экран использует `resources`, `practice` и `selfCheck`.
- Пустые `description`, `controlEvaluationTools`, `usefulResources`, `indicator` возвращаются как `null`; UI рендерит для них `—`/«Не указано».
- Ошибки: `400 BAD_REQUEST` — id не положительное целое; `404 NOT_FOUND` — id отсутствует в `matrix.seed.json`.
- `GET /api/competences/:id/study` и `/api/competences/:id/matches` остаются без изменений контракта.
- `description`, `controlEvaluationTools`, `usefulResources`, `indicator` берутся из `matrix.seed.json`; `requirements` и `approver` — из `criteria.seed.json`; материалы — из `StudyPlan`/`resources.seed.json`.
- На фронтенде `CompetenceDetail` и `StudyPlan` описаны в `web/src/api/types.ts`; `competencePath(id)` валидирует положительный целый id, `competenceHash(id)` формирует `#/competences/:id`.

## 4. Решения из spec

См. [spec.md](spec.md) §4: один агрегирующий read-only endpoint; матрица — источник полей компетенции, критерии — требований и проверяющего, существующий `StudyPlan` — материалов; fallback-заглушки при отсутствии карточки критериев/материалов и пустых полях матрицы; `now` для TTL материалов; hash-маршрут `#/competences/:id`; двухколоночная компоновка «слева детали — справа материалы».

## 5. Границы модели

Архитектура рассчитана на локальный доверенный контур и один профиль: данные читаются из seed-файлов без записи. При появлении редактирования компетенций или многопользовательского режима понадобятся отдельные write-контракты и авторизация; текущий read-only endpoint для этого не предназначен.
