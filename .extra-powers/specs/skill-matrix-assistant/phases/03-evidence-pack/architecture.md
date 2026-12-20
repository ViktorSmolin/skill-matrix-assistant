# Архитектура

**Фаза:** `03-evidence-pack`  
**Spec:** [spec.md](spec.md)

## 1. Обзор

```mermaid
flowchart TD
  CLI["CLI plan / pack"] --> Ev["core/evidence"]
  Ev --> Match["core/matching (matchTask)"]
  Ev --> Crit["core/criteria"]
  Ev --> Store["core/tasks (loadTasks)"]
  CLI --> Out["Markdown / JSON / files"]
```

## 2. Дерево файлов

```text
NEW src/core/evidence/index.ts
NEW src/cli/evidence.ts
MODIFIED src/cli/index.ts
NEW tests/evidence.test.ts
NEW tests/cli-evidence.test.ts
MODIFIED src/core/criteria/index.ts   # optional source на CriteriaCard; questionsForApprover/notCounted в criteria
MODIFIED CLAUDE.md
```

## 3. Поток данных

```mermaid
sequenceDiagram
  participant U as Пользователь
  participant CLI as CLI plan/pack
  participant Ev as core/evidence
  participant M as core/matching
  participant S as tasks store
  participant C as criteria

  U->>CLI: pack 8375 AB#1001 --out packs/8375-AB1001.md
  CLI->>S: load tasks, найти задачу
  CLI->>C: load criteria, карточка 8375
  CLI->>M: matchTask(task, criteria) → suggestion
  CLI->>Ev: buildEvidencePlan / buildEvidencePack
  Ev-->>CLI: план и пакет (files, links, defenseComment, checklist)
  CLI-->>U: Markdown-файл или JSON
```

## 4. Контракты

`EvidencePlan`:
- `{ taskId, competenceId, competenceName, verdict, confidence, items: [{ checklistItem, status: done|missing, evidence? }], actions: [{ action, expectedArtifact }] }`.

`EvidencePack`:
- `{ taskId, competenceId, competenceName, level, matrixVersion, criteriaVersion, files: [{ name, type }], links: [{ title, url }], defenseComment, criteriaChecklist: [{ item, status, evidence }], source: { description, controlEvaluationTools, indicator }, questionsForApprover: string[], history: [] }`.

Правила сборки (детерминированно):
- `items`: пункт `taskChecklist` считается `done`, если он есть в `suggestion.matchedCriteria`, иначе `missing`;
- `actions`: для каждого `missingEvidence` — действие «Добрать доказательство: …»; если пробел — «Нет артефакта: type» → ожидаемый артефакт этого типа;
- `links`: каждый артефакт задачи с непустым `url` → `{ title: label || `${type} ${taskId}`, url }`;
- `files`: артефакты без `url` → `{ name: label || type, type }`;
- `defenseComment`: 2–4 предложения — задача, что подтверждено (`matchedCriteria`), какие ссылки приложены, что осталось добрать (если есть);
- `source` берётся из карточки критерия (`source.description`, `controlEvaluationTools`, `indicator`) дословно; `questionsForApprover` — из `criteria.questionsForApprover ?? []`;
- `matrixVersion` — из `matchSuggestion.matrixVersion`; `criteriaVersion` — из `suggestion.criteriaVersion`.

Markdown-пакет содержит разделы: шапка, «Требования матрицы», «Чек-лист», «Файлы», «Ссылки», «Комментарий к защите», «Вопросы проверяющему», «История».

## 5. Границы модели

Пакет — черновик для ручного переноса в официальную карточку; файлы физически не загружаются (лимит 10×25 МБ — правило фазы 07/будущей интеграции). Пробелы и статусы отражают детерминированный матчер; при `needs_evidence` пакет всё равно собирается с явным списком недостающего.
