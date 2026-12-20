# Архитектура

**Фаза:** `05-learning-coach`  
**Spec:** [spec.md](spec.md)

## 1. Обзор

```mermaid
flowchart TD
  CLI["CLI study id"] --> Learn["core/learning"]
  Learn --> Crit["core/criteria (card)"]
  Learn --> Res["resources.seed.json"]
  Learn --> Out["StudyPlan (text/JSON)"]
```

## 2. Дерево файлов

```text
NEW resources.seed.json
NEW src/core/learning/index.ts
NEW src/cli/study.ts
MODIFIED src/cli/index.ts
NEW tests/learning.test.ts
NEW tests/cli-study.test.ts
MODIFIED CLAUDE.md
```

## 3. Поток данных

```mermaid
sequenceDiagram
  participant U as Пользователь
  participant CLI as CLI study
  participant L as core/learning
  participant C as criteria
  participant R as resources.seed
  U->>CLI: study 8375 [--json]
  CLI->>C: load criteria, карточка 8375
  CLI->>R: load resources (APP_RESOURCES_PATH или корень)
  CLI->>L: buildStudyPlan(id, criteria, resources, now)
  L-->>CLI: StudyPlan (concepts, resources, practice, selfCheck)
  CLI-->>U: текст или JSON
```

## 4. Контракты

`Resource`:
- `{ competenceId, title, url, sourceType, concepts: string[], verifiedAt: string | null, ttlDays: number }`.

`resources.seed.json`:
- `{ schemaVersion: "1.0.0", resources: Resource[] }`; для 18 приоритетных компетенций; `verifiedAt` и `ttlDays` заданы.

`StudyPlan`:
- `{ competenceId, competenceName, reason: 'knowledge_gap', concepts: string[], resources: Array<{ title, url, sourceType, expiresAt: string, fresh: boolean }>, practice: { action, expectedArtifact }, selfCheck: string[], status: 'planned' }`.

Правила:
- `concepts` — пункты `criteria.taskChecklist` (в карточках 4–5);
- `resources` — только ресурсы этой компетенции с `isResourceFresh(resource, now)` (2–3 в плане при наличии; в seed по 2 на компетенцию); свежесть: `verifiedAt` непустой и `now <= verifiedAt + ttlDays`; сортировка: official/internal_docs раньше остальных, затем title; если нет свежих — пустой массив и `practice` остаётся;
- `practice.action` — «Применить на рабочей задаче: …» на основе `evidencePackage`; `practice.expectedArtifact` — первые до 2 пунктов `evidencePackage` через `; `;
- `selfCheck` — вопросы из `criteria.questionsForApprover` (до 3; у части карточек 1–2);
- `APP_RESOURCES_PATH` или `resources.seed.json` в корне проекта; `now` параметр для тестируемости.

## 5. Границы модели

Seed содержит официальные root-разделы документации (MDN, react.dev, Chrome DevTools, ESLint, TypeScript, git-scm, modelcontextprotocol.io) без выдуманных глубоких ссылок; проверка доступности URL в сети — вне фазы. Просроченные материалы отсекаются по TTL; LLM-конспекты и веб-поиск — вне фазы. Практика всегда привязана к рабочей задаче, pet-проект не засчитывается.
