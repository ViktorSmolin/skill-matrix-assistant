# Архитектура

**Фаза:** `02-matching`  
**Spec:** [spec.md](spec.md)

## 1. Обзор

```mermaid
flowchart TD
  CLI["CLI task / match"] --> Ing["core/tasks/ingest"]
  CLI --> Match["core/matching/engine"]
  CLI --> Store["core/tasks/store (tasks.seed.json)"]
  Ing --> Store
  Match --> Store
  Match --> Crit["core/criteria (criteria.seed.json)"]
  Match --> Val["валидатор: id/цитаты/артефакты/порог"]
```

## 2. Дерево файлов

```text
NEW src/core/criteria/index.ts
NEW src/core/tasks/store.ts
NEW src/core/tasks/ingest.ts
NEW src/core/tasks/index.ts
NEW src/core/matching/engine.ts
NEW src/core/matching/index.ts
NEW src/cli/tasks.ts
NEW src/cli/match.ts
MODIFIED src/cli/index.ts             # роутинг task/match/progress
NEW tests/tasks.test.ts
NEW tests/matching.test.ts
NEW tests/cli-matching.test.ts
NEW tests/fixtures/tasks.seed.json
MODIFIED CLAUDE.md                    # команды task/match
```

## 3. Поток данных

```mermaid
sequenceDiagram
  participant U as Пользователь
  participant CLI as CLI
  participant Ing as tasks/ingest
  participant Store as tasks/store
  participant Match as matching/engine
  participant Crit as criteria

  U->>CLI: task import --file tasks.json
  CLI->>Ing: importTasks(raw, {projectType})
  Ing->>Ing: валидация + redaction + qualityFlags
  Ing->>Store: upsert по taskId (revision+1)
  Store-->>CLI: импортировано/обновлено/отклонено
  U->>CLI: match task AB#1001
  CLI->>Store: get task
  CLI->>Crit: load criteria (18)
  CLI->>Match: matchTask(task, criteria)
  Match-->>CLI: MatchSuggestion[] (verdict, confidence, matched, missing, quotes)
```

## 4. Контракт `MatchSuggestion` (JSON)

```json
{
  "taskId": "AB#1001",
  "competenceId": 8375,
  "competenceName": "Spec-driven development: исполнение спецификации",
  "verdict": "needs_evidence",
  "confidence": 80,
  "matchedCriteria": ["..."],
  "missingEvidence": ["..."],
  "evidenceQuotes": ["..."],
  "recommendedArtifacts": ["..."],
  "criteriaVersion": "criteria.seed.json@1.0.0",
  "matrixVersion": "2026-12-11"
}
```

Правила детерминированного матчинга MVP:
- `projectType !== 'work'` → пустой список;
- retrieval score: попадания `candidateTaskSignals` в `rawText` задачи (регистронезависимо); кандидаты с 0 попаданий отбрасываются, top-5 по score;
- checklist coverage: доля пунктов `taskChecklist`, у которых ≥40% значимых слов (длина ≥4) встречаются в `taskText`;
- artifact coverage: ожидаемые типы артефактов выводятся из текста `evidencePackage`/`taskChecklist` по словарю (`PR`→`pr`, `CI`→`ci`, `спецификац`/`spec`→`spec`, `тест`→`test_report`, `harness`/`лог`→`log`, `ADR`→`adr`, `скриншот`→`screenshot`, `tsconfig`/`конфиг`→`config`); покрытие = присутствующие типы / ожидаемые;
- metric: если в `threshold` есть цифра/%, а в `taskText` нет цифр — штраф; иначе метрика считается наблюдаемой;
- `retrievalNorm = hits / max(1, signals.length)`; `checklistCoverage = checklist.length === 0 ? 1 : matched/total`; `artifactCoverage = expected.length === 0 ? 1 : presentExpected/expected.length`; `metricScore = threshold без цифр ? 1 : (в taskText без URL и id-токенов вида AB#1001/#456 есть цифра/процент ? 1 : 0)`; `confidence = round(40*checklistCoverage + 25*artifactCoverage + 20*metricScore + 15*retrievalNorm)`;
- `verdict`: `ready_for_review` только если `confidence >= 75` и `missingEvidence.length === 0`; `needs_evidence` если `confidence >= 40`; иначе `not_match` (в выдаче CLI оставляем только `ready_for_review`/`needs_evidence`);
- `missingEvidence`: непокрытые пункты чек-листа + отсутствующие ожидаемые типы артефактов + отсутствие метрики;
- `evidenceQuotes`: до 3 цитат из title/description/artifact summary, содержащих сработавший сигнал.

Поле `verdict` — рабочее имя; в `criteria.seed.json` (`appContract.matchOutputItem`) то же значение называется `status` (`needs_evidence` / `ready_for_review`); `not_match` в выдаче CLI скрывается. Поля `taskId`, `competenceName`, версии — аддитивные к контракту seed.

`matchCompetence(competenceId, tasks, cards)` — тот же расчёт для выбранной компетенции по всем `work`-задачам; сортировка: `ready_for_review` → `needs_evidence` → `not_match` (скрываем), внутри по confidence убыв., затем по taskId.

## 5. Границы модели

Алгоритм — эвристический baseline без LLM; он не понимает синонимы и сложную семантику, поэтому не выдаёт `ready_for_review` без формального покрытия чек-листа и артефактов. Фаза 04 (LLM) уточняет формулировки и смысл, но контракт `MatchSuggestion` и валидатор сохраняются.
