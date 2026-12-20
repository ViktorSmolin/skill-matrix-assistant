# Схема приложения: личный помощник по закрытию компетенций

> Назначение: превращать рабочие задачи и артефакты в понятные кандидаты на защиту компетенций и подсказывать, чего не хватает.
>
> **Границы:** приложение — личный навигатор/органайзер. Оно **не закрывает** компетенции само по себе, **не** является официальным источником оценки и **не** заменяет проверяющего. Засчитываются только рабочие проекты; pet-проекты не принимаются. Финальное подтверждение делает **ТОКАРЕНКО ПАВЕЛ ВЛАДИМИРОВИЧ**.

## 1. Принципы

1. **Сначала логика, потом системный дизайн.** Документ фиксирует «что и в каком порядке происходит», без выбора БД/фреймворков.
2. **Два справочника разделены:**
   - матрица и критерии (`matrix.seed.json`, `criteria.seed.json`) — что требуется;
   - профиль и прогресс (статусы `confirmed/studying/not_started`, баллы) — что уже есть у Смолина.
3. **Прогресс меняется только после подтверждения проверяющего.** Подсказки матчера на прогресс не влияют.
4. **Только рабочие проекты** (`projectType=work`). Pet/unknown отсекаются до матчинга.
5. **Рекомендация, а не приговор.** LLM даёт кандидатов и пробелы; итог — решение человека.
6. **Версионируемость.** Матрица, критерии, промпты и результаты матчинга версионируются; новая матрица загружается через импорт и diff.

## 2. Общая схема

```mermaid
flowchart TB
  subgraph SRC["Внешние источники"]
    XLSX["Новая матрица XLSX/JSON"]
    TRACKER["Рабочие задачи: Azure Boards / TFS"]
    GIT["Git / PR / CI"]
    LLM["LLM-провайдер (опционально, через адаптер)"]
  end

  subgraph B1["1. Matrix & Criteria Store"]
    IMP["Импорт матрицы + diff версий"]
    MJSON["matrix.seed.json"]
    CJ["criteria.seed.json"]
  end

  subgraph B2["2. Profile & Goal"]
    PROF["Профиль Смолина: уровни, статусы, баллы"]
    GOAL["Цель Middle+ и пороги"]
    ROAD["Roadmap и приоритеты"]
  end

  subgraph B3["3. Task & Evidence Ingestion"]
    FILTER["Фильтр work/pet + redaction секретов"]
    TSTORE["Задачи и артефакты (TaskCard)"]
  end

  subgraph B4["4. Matching Engine"]
    RETR["Retrieval top-K: lexical + semantic"]
    SCORE["Оценка критериев: LLM-адаптер / deterministic"]
    VALID["Валидация: id, цитаты, артефакты, метрики"]
    DECISION["Решение пользователя: принять / отклонить"]
  end

  subgraph B5["5. Evidence Coach"]
    GAP["Чего не хватает по чек-листу"]
    PACK["Пакет доказательств"]
  end

  subgraph B6["6. Progress & Roadmap Engine"]
    CALC["Пересчёт баллов и пробелов"]
    NEXT["Следующие действия"]
  end

  subgraph B7["7. Review & Export"]
    UI["Кабинет: задачи ↔ компетенции"]
    EXPORT["Экспорт пакета проверяющему"]
  end

  subgraph B8["8. LLM / Harness Adapter"]
    PROMPT["Реестр промптов и версий"]
    LLMLOG["Лог запросов: provenance, cache, redaction"]
  end

  XLSX --> IMP --> MJSON --> CJ
  CJ --> RETR
  TRACKER --> FILTER
  GIT --> FILTER
  FILTER --> TSTORE --> RETR
  RETR --> SCORE --> VALID --> DECISION
  LLM --> SCORE
  SCORE --> PROMPT
  SCORE --> LLMLOG
  VALID --> GAP --> PACK --> EXPORT
  DECISION --> TSTORE
  DECISION --> GAP
  PROF --> CALC
  GOAL --> CALC
  MJSON --> CALC
  PACK --> CALC
  CALC --> ROAD --> NEXT
  NEXT --> UI
  GAP --> UI
  TSTORE --> UI
  EXPORT --> UI
```

## 3. Блоки приложения

| # | Блок | Ответственность | Вход | Выход | Приоритет |
| ---: | --- | --- | --- | --- | --- |
| 1 | **Matrix & Criteria Store** | Хранит матрицу и критерии, версии, импорт новой матрицы, diff и применение изменений | XLSX/JSON новой матрицы | `matrix.seed.json`, `criteria.seed.json`, diff-отчёт | MVP |
| 2 | **Profile & Goal** | Профиль сотрудника, утверждённый/заработанный уровень, статусы компетенций, баллы, цель Middle+, roadmap | Статусы из skill-matrix/ручные, матрица | Текущий прогресс, пробелы, приоритеты | MVP |
| 3 | **Task & Evidence Ingestion** | Приём рабочих задач и артефактов, фильтр work/pet, redaction секретов, нормализация в `TaskCard` | Azure Boards/TFS, Git/PR/CI или ручной JSON/CSV | `TaskCard` + `Artifact[]` | MVP (ручной импорт), позже коннекторы |
| 4 | **Matching Engine** | Поиск кандидатов «задача → компетенции» и «компетенция → задачи», оценка по критериям, валидация | `TaskCard`, `criteria.seed.json` | `MatchSuggestion[]` с confidence, matched/missing, цитатами | MVP |
| 5 | **Evidence Coach** | Превращает пробелы в действия: какой артефакт добавить, где взять, как проверить; собирает пакет доказательств | `MatchSuggestion`, карточка критерия | Чек-лист задач, `EvidencePack` | MVP |
| 6 | **Progress & Roadmap Engine** | Пересчёт баллов/порогов по категориям, покрытия кластеров, контрольных точек roadmap (AI первыми, затем Trainee) | Подтверждённые статусы, матрица, цель | Дашборд прогресса, «что делать следующим» | MVP |
| 7 | **Review & Export (UI/CLI)** | Кабинет: очередь задач, карточки матчей, обратный поиск, решения пользователя, экспорт пакета проверяющему | Результаты блоков 4–6 | UI/CLI, Markdown/PDF-пакет, обратная связь | MVP: CLI/MD, позже UI |
| 8 | **LLM / Harness Adapter** | Провайдер-агностичный вызов LLM, реестр промптов, кэш, таймауты, логирование, redaction | `TaskCard` + top-K критериев, конфиг | JSON-ответ LLM + метаданные запроса | MVP (optional, mock/локально) |

## 4. Логика работы: сквозные сценарии

### 4.1. Загрузка новой матрицы

```mermaid
sequenceDiagram
  actor U as Пользователь
  participant IMP as Импортер
  participant ST as Matrix Store
  participant CAT as Criteria Store
  participant PR as Progress Engine

  U->>IMP: загрузить new_matrix.xlsx / specialization.json
  IMP->>IMP: parse + нормализация + валидация
  IMP->>ST: diff с текущей версией
  ST-->>U: отчёт: добавлено / удалено / изменено
  U->>ST: подтвердить применение (или отклонить)
  ST->>ST: сохранить новую версию (старая остаётся)
  ST->>CAT: пересобрать каталог критериев
  ST->>PR: пересчитать пробелы и roadmap
  PR-->>U: новая картина до Middle+
```

Правила:
- импорт ничего не перезаписывает молча: сначала diff и подтверждение;
- при обновлении матрицы защищённые компетенции остаются в истории (по id/наименованию);
- неоднозначности (смена кластера/категории/критерия) попадают в отчёт на ручную проверку.

### 4.2. Новая рабочая задача → кандидаты на закрытие (главный сценарий)

```mermaid
sequenceDiagram
  actor U as Пользователь
  participant ING as Ingestion
  participant RETR as Retrieval
  participant LLM as Оценка (LLM/детерминированно)
  participant VAL as Валидатор
  participant UI as Кабинет

  U->>ING: добавить/импортировать задачу (Azure ID, PR, CI, артефакты)
  ING->>ING: projectType == work? нет → отклонить
  ING->>ING: redaction секретов, нормализация в TaskCard
  ING->>RETR: TaskCard + criteria.seed.json
  RETR->>RETR: lexical + semantic → top-K (5) кандидатов
  RETR->>LLM: задача + 5 карточек критериев
  LLM-->>VAL: JSON: competenceId, verdict, matched, missing, quotes
  VAL->>VAL: проверить id, цитаты, обязательные артефакты, метрики
  VAL-->>UI: MatchSuggestion[] (ready_for_review / needs_evidence)
  U->>UI: согласен / не подходит / добавить артефакт
  UI-->>ING: обновить EvidenceItem, статус задачи
```

Статусы предложения матча:
- `suggested` — кандидат найден, но пока без оценки полноты;
- `needs_evidence` — критерий подходит частично, есть список пробелов;
- `ready_for_review` — все обязательные артефакты и пороги по карточке есть;
- `accepted` — пользователь согласен, пакет идёт на защиту;
- `rejected` — не подходит (идёт в обратную связь для калибровки).

**Важно:** даже `accepted` не меняет официальный прогресс. Прогресс меняется только после подтверждения проверяющим (импорт статуса `confirmed`).

### 4.3. Компетенция → подходящие задачи (обратный поиск)

1. Пользователь выбирает компетенцию из пробелов (например, `8375` или `8333`).
2. Система берёт её карточку критерия и ищет по всем сохранённым `TaskCard` + PR/CI:
   - сначала retrieval по `candidateTaskSignals` и описанию критерия;
   - затем оценка/чек-лист по каждой задаче;
   - результат сортируется: `ready_for_review` → `needs_evidence` (меньше пробелов) → `not_match`.
3. Для каждой задачи показывается: что уже есть, чего не хватает, какой артефакт добавить.
4. Выбирается задача, где до готовности осталось 1–2 действия.

### 4.4. Подготовка и отправка пакета на защиту

В карточке компетенции skill-matrix материалы для защиты прикрепляются в трёх видах (вкладка «Материалы для защиты»):
- **Файлы** — до 10 файлов, каждый до 25 МБ;
- **Ссылки** — пары «Ссылка + Название» (кнопка «Добавить ссылку»);
- **Комментарий к защите** — текстовое обоснование.

Вкладка «История» хранит события по компетенции. Наш `EvidencePack` должен содержать ровно эти секции (`files[]`, `links[]`, `defenseComment`, `history[]`) плюс чек-лист соответствия критериям, чтобы пользователь мог перенести пакет в официальную карточку один в один.

```mermaid
flowchart LR
  A["Match ready_for_review"] --> B["EvidencePack: файлы, ссылки, комментарий к защите + чек-лист"]
  B --> C["Чек-лист критерия: все пункты отмечены?"]
  C -- нет --> D["Вернуть в Evidence Coach: список пробелов"]
  C -- да --> E["Пользователь переносит материалы в карточку skill-matrix и отправляет проверяющему"]
  E --> F["Проверяющий подтверждает / возвращает"]
  F -- подтверждено --> G["Статус confirmed → пересчёт прогресса и roadmap"]
  F -- возврат --> D
```

### 4.5. Пересчёт прогресса

- Источник правды по прогрессу — подтверждённые статусы (`confirmed`) + версия матрицы.
- Для каждой категории считаются: набранные баллы, порог следующего уровня и целевого Middle+, суммарные баллы по кластерам, список недостающих компетенций.
- Учитывается приоритет: сначала AI Engineering (11 компетенций), затем гейт Trainee (7), затем остальные по roadmap.
- Подсказки матчера отображаются отдельно как «потенциал», не суммируются с подтверждёнными баллами.

## 5. Сущности (концептуально, без финальной схемы БД)

| Сущность | Ключевые поля | Назначение |
| --- | --- | --- |
| `MatrixVersion` | version, importedAt, sourceHash, fileName, counts | Версия матрицы |
| `Competence` | id, name, category, cluster, levels[], description, controlEvaluationTools, indicator | Актуальная компетенция |
| `CriteriaCard` | competenceId, criterionType[], threshold, period, evidencePackage[], taskChecklist[], questionsForApprover[], candidateTaskSignals[], notCounted[] | Рабочая карточка для матчинга |
| `EmployeeProgress` | levelApproved, levelEarned, scoresMain/Add/Leadership, confirmedIds, studyingIds, matrixVersion | Прогресс Смолина |
| `Goal` | targetLevel, thresholds, roadmapId | Цель Middle+ |
| `RoadmapStep` | week, priorityGroup, competenceIds[], evidencePackHint | Шаг плана |
| `TaskCard` | taskId, project, projectType, title, description, acceptanceCriteria, url, source, createdAt | Рабочая задача |
| `Artifact` | type (pr/ci/spec/test/log/screenshot/dashboard/adr/eval), url, summary, rawHash | Доказательство внутри задачи |
| `MatchSuggestion` | taskId, competenceId, verdict, confidence, matchedCriteria[], missingEvidence[], evidenceQuotes[], recommendedArtifacts[], criteriaVersion, llmRunId | Результат матчинга |
| `EvidenceItem` | taskId, competenceId, artifactId, checklistItem, status | Собранное доказательство |
| `Decision` | suggestionId, decision (accepted/rejected), comment, decidedAt | Обратная связь пользователя |
| `Submission` | competenceId, taskId, pack, sentTo, status (sent/confirmed/returned), comment | Отправка на защиту |
| `LlmRun` | runId, provider, model, promptVersion, inputHash, outputJson, tokens, createdAt, latencyMs | Лог/провенанс запросов |

## 6. Правила и состояния

### 6.1. Правила (инварианты)

- `projectType != 'work'` → никаких кандидатов и никакого прогресса.
- `competenceId` только из `competenceId` текущей версии матрицы.
- `ready_for_review` невозможен без всех обязательных артефактов из `evidencePackage` и порогов из `threshold`.
- `evidenceQuotes` проверяются на наличие в исходных данных; нет цитаты — нет высокого confidence.
- `confirmed` выставляется только человеком-проверяющим (или импортом из официального skill-matrix), не программой.
- Изменение матрицы → новая `MatrixVersion`; старая не удаляется; пересчёт прогресса — после подтверждения импорта.
- Секреты/токены/персональные данные не попадают в `TaskCard` и логи LLM (redaction).

### 6.2. Состояния задачи / матча

```
Task:        new → normalized → matched → has_candidates → evidence_collected → submitted → confirmed
Match:       suggested → needs_evidence → ready_for_review → accepted / rejected
Submission:  draft → sent → confirmed / returned → needs_evidence
Matrix:      current → diff_pending → applied (new current) / rejected
```

## 7. Порядок детализации (сначала логика, потом системный дизайн)

### Этап A. Логика работы (прорабатываем по одному блоку)

1. **Matrix & Criteria Store** — формат импорта, правила валидации, diff и применение; пересборка критериев.
2. **Profile & Goal** — как считаются баллы/пороги, откуда берутся статусы, как формируется roadmap и приоритет AI → Trainee.
3. **Task & Evidence Ingestion** — какие поля обязательны, какие артефакты бывают, фильтр work/pet, redaction, ручной ввод/CSV/коннекторы.
4. **Matching Engine** — retrieval, scoring, промпт и JSON-контракт, валидаторы, обратная связь, пороги confidence.
5. **Evidence Coach** — алгоритм «чего не хватает → что сделать», шаблоны пакетов доказательств, экспорт.
6. **Review & Export** — сценарии пользователя, состояния, экраны/CLI-команды, формат пакета проверяющему.

### Этап B. Системный дизайн (после утверждения логики)

- архитектура компонентов (CLI/BFF/UI), границы модулей;
- хранилище (JSON/SQLite/Postgres), схема таблиц, миграции, версионирование;
- API/контракты, форматы обмена;
- LLM-адаптер: провайдеры, конфиг, кэш, лимиты, redaction, observability;
- безопасность и соответствие правилам (work-only, approved harness, секреты);
- тестирование: golden-set задач, unit/e2e, метрики матчинга;
- упаковка и запуск (CLI, локально, позже корпоративный контур).

## 8. MVP-объём

Минимально полезная версия, которую можно собрать и проверить на реальных задачах:

1. `matrix.seed.json` + `criteria.seed.json` (уже есть), импорт новой матрицы (уже есть).
2. Ручной ввод/импорт 10–20 `TaskCard` из рабочих проектов (JSON/CSV).
3. Детерминированный retrieval + опциональная оценка (mock/локальный LLM через адаптер).
4. Выдача `MatchSuggestion` в Markdown/JSON: `ready_for_review` / `needs_evidence` + пробелы.
5. Прогресс до Middle+ по подтверждённым статусам (из текущего профиля) и roadmap-приоритеты.
6. Экспорт пакета доказательств в Markdown.

Всё, что за пределами MVP (полная веб-UI, живые коннекторы Azure/Git, эмбеддинги, PDF, многопользовательский режим), — после проверки логики на MVP.

## 9. Детализация логики блоков (итоги обсуждения)

### 9.1. Блок 1 — Matrix & Criteria Store

- Хранит две вещи: матрицу (`matrix.seed.json`) и карточки критериев (`criteria.seed.json`), плюс историю версий матрицы.
- Импорт новой матрицы (`tools/import-matrix.js`): `.xlsx` в формате `Competency_matrix_report.xlsx` или JSON API; нормализация; валидация; diff; подтверждение пользователя; затем новая версия.
- Поля матрицы: `id`, название, категория, кластер, уровни/баллы, `description`, `controlEvaluationTools`, `usefulResources` (= `artifacts`, «Полезные ресурсы»), `indicator`, `isActual`, `isDraft`, `expiredAt`.
- При пересборке критериев: текст не изменился → карточка остаётся; изменился → флаг `needs_review`; компетенция удалена → `archived` (история защит сохраняется).
- Ничего не перезаписывается молча: сначала diff, потом применение. Расхождения кластеров/категорий в xlsx (например, 8343, 8364–8366, 8368) ловятся diff-ом.
- Prod и dev — разные конфиги, данные не смешиваются.
- Осталось: хранилище версий (папка версий/`previousVersion`), явный флаг подтверждения применения, флаги `needs_review/archived`.

### 9.2. Блок 2 — Profile & Goal

- Профиль: ФИО/ID, специализация, утверждённый уровень (внешний факт), заработанный уровень (расчёт), следующий уровень, баллы по категориям, подтверждённые/изучаемые/архивные компетенции, проверяющий.
- Статусы: `confirmed`, `studying`, `not_started`, `archived`. Только `confirmed` даёт официальные баллы.
- **Цель — настраиваемая, Middle+ не является конечной.** Лестница: `Trainee → Junior → Junior+ → Middle → Middle+ → Senior`. Для каждого уровня считаются пороги; движок показывает «заработанный / следующий / текущая цель».
- `Goal`: `targetLevel` (любой уровень), `status` (`active/achieved/archived`), `horizonWeeks`, `priorityOverrides[]`, `milestones[]`; история целей сохраняется; после достижения можно выбрать следующую ступень (например, Senior).
- `ProgressSnapshot` хранит готовность по всем уровням (сколько осталось основных/дополнительных/эффективности), ближайший шаг и разрывы до цели.
- Источники: импорт из skill-matrix (`person/get_competences`, `person/get_levels`, `person/find`) + локальные статусы приложения; локальные подсказки не меняют официальный прогресс.
- Снимок прогресса сохраняется по каждой версии матрицы; после новой матрицы пересчёт по новым порогам, старые снимки остаются.
- Осталось: `profile.seed.json`, `goal.seed.json`, `calculateProgress(...)`.

### 9.3. Блок 3 — Task & Evidence Ingestion

- Вход: ручной ввод/JSON/CSV (MVP), позже коннекторы Azure Boards/TFS, Git/PR, CI, документы.
- Выход: `TaskCard` + `Artifact[]`.
- Поля `TaskCard`: `taskId`, `source`, `project`, `projectType` (`work/pet/unknown`), `title`, `description`, `acceptanceCriteria`, `url`, `artifacts[]`, `rawText`, `qualityFlags`, `createdAt/updatedAt/revision`.
- Поля `Artifact`: `type` (`pr`, `commit`, `ci`, `spec`, `test_report`, `log`, `screenshot`, `dashboard`, `adr`, `eval`, `review`), `url`, `label`, `summary`, `capturedAt`, `hash`.
- Логика: приём → жёсткий фильтр `projectType === work` (pet отбрасывается, unknown требует подтверждения) → проверка обязательных полей → redaction секретов/токенов/персональных данных → нормализация текста → привязка артефактов → quality flags → идемпотентное сохранение по `taskId` (ревизии, без дублей).
- Правила: без артефактов нельзя `ready_for_review`; секреты не сохраняем и не отправляем в LLM; артефакт должен быть воспроизводим по ссылке.
- Осталось: `tasks.seed.json` (или SQLite), шаблон ручного ввода, валидатор, redaction, 3–5 примеров задач.

### 9.4. Блок 4 — Matching Engine

- Вход: `TaskCard`, `CriteriaCard[]`, опционально `LlmClient`; выход: `MatchSuggestion[]`.
- `MatchSuggestion`: `taskId`, `competenceId`, `verdict` (`not_match/needs_evidence/ready_for_review`), `confidence` 0–100, `matchedCriteria[]`, `missingEvidence[]`, `evidenceQuotes[]`, `recommendedArtifacts[]`, версии (`criteriaVersion`, `matrixVersion`, `llmRunId`).
- Шаги: фильтры → retrieval top-K (лексика `candidateTaskSignals` + семантика; MVP — лексика) → оценка (детерминированная обязательна, LLM опциональна) → валидатор → confidence → реакция пользователя (`accepted/rejected`).
- Валидатор: только `id` из актуального seed; цитаты существуют в исходнике; без обязательных артефактов нет `ready_for_review`; измеримые пороги проверяются по числам; pet/секреты отсекаются.
- Confidence: `0.40 * покрытие чек-листа + 0.25 * обязательные артефакты + 0.20 * метрика/порог + 0.15 * retrieval-близость`; `ready_for_review` при `≥75` и всех обязательных пунктах; `40–74` → `needs_evidence`; без цитат confidence ≤ 40.
- Обратный режим «компетенция → задачи»: тот же движок по всем сохранённым `TaskCard`, сортировка `ready_for_review → needs_evidence`.
- Кэш по `taskRevision + criteriaVersion + matrixVersion + promptVersion + model`; обратная связь кладётся в `Decision` и golden-set (20–30 задач, precision@3 ≥ 0.7, false-ready = 0).
- Осталось: модуль `matchTask`, `matchCompetence`, `llmClient`-адаптер, валидатор, golden-set.

### 9.5. Блок 5 — Evidence Coach + Learning Coach

Блок закрывает два случая: «не хватает артефакта» и «нужно сначала изучить».

**Типы пробелов:**
- `evidence_gap` — артефакт есть или его легко приложить → действия по добору;
- `knowledge_gap` — нужно изучить/разобраться → `StudyPlan` + практика на рабочей задаче;
- `experience_gap` — нужен рабочий проект со стеком; если его нет → блокер тимлиду (pet не подходит);
- `clarification_gap` — вопрос проверяющему из `questionsForApprover`.

**Официальные материалы для защиты в skill-matrix (вкладка «Материалы для защиты»):**
- **Файлы** — до 10 файлов, каждый до 25 МБ;
- **Ссылки** — пары «Ссылка + Название»;
- **Комментарий к защите** — текстовое обоснование;
- вкладка **«История»** — события по компетенции.

`EvidencePack` содержит ровно эти секции: `files[]`, `links[]` (`{title, url}`), `defenseComment`, `history[]`, плюс `criteriaChecklist` (пункт критерия → какой файл/ссылка его подтверждает), дословные формулировки матрицы и `questionsForApprover`. Валидатор: ≤10 файлов/≤25 МБ, у ссылки обязательны URL и название, комментарий не пустой, всё из рабочих проектов, без секретов, pet не принимается.

**Evidence Coach:** `EvidenceItem` (пункт чек-листа → статус `done/partial/missing` + артефакт + цитата), `EvidencePlan` (что добрать: действие, где, какой артефакт, как проверить, кому показать), `EvidencePack`; статусы `draft → sent → confirmed/returned`; возврат проверяющего превращается в новые пробелы. Пакет после отправки — иммутабельный снимок с версиями и хэшами артефактов.

**Learning Coach (`StudyPlan`):**
- поля: `competenceId`, `reason`, `concepts[]` (3–5 понятий), `resources[]`, `practice` (рабочая задача/пилот), `expectedArtifact`, `selfCheck[]`, `status` (`planned → learning → practiced → evidence_collected`), `hoursSpent`, `blocker`.
- материалы: (1) `usefulResources` из матрицы; (2) внутренние источники (Confluence/стандарты/доклады/примеры в репозитории); (3) официальная документация; (4) проверенные статьи/доклады; (5) LLM — только для запросов/ранжирования/конспекта, ссылки проверяются кодом.
- **Объём:** ≤3–5 понятий, ≤6 поисковых запросов, 2–3 обязательных ресурса (основной + практический + внутренний пример), ≤5 дополнительных скрытых ссылок, 60–90 минут до практики, 1 действие на рабочей задаче, конспект на 1 страницу; выбор — по покрытию понятий (жадный set-cover), а не по количеству ссылок.
- **Актуальность:** LLM не утверждает версии по памяти; сверка с версиями рабочего проекта (`package.json`/lockfile/browserslist, `Chrome 135+`, React 19 и т.д.); проверка даты/версии/`deprecated`; TTL: AI/MCP/локальные модели и безопасность — 30 дней, React/Next/Vite/Vue/Bun/Node — 30–90, TS/JS/Web API/DevTools/a11y/тесты — 90–180, стандарты — 180, внутренние — 90, статьи — не старше 12–18 месяцев; поля `publishedAt`, `updatedAt`, `checkedVersion`, `verifiedAt`, `freshnessStatus`, `deprecated`, `nextCheckAt`; перепроверка при истечении TTL, обновлении матрицы и зависимостей проекта; формула: релевантность 0.45 + авторитет 0.25 + свежесть/версия 0.20 + практичность 0.10.
- Практика обязательно на рабочей задаче; изучение статьи/видео само по себе компетенцию не закрывает; pet не засчитывается.
- LLM в поиске умеет: генерировать запросы, вызывать поиск/фетч, фильтровать по allowlist/версии, сжимать в 1–3 тезиса, останавливаться при покрытии понятий, честно возвращать `no_fresh_source`.
- Осталось: схемы `EvidencePlan/EvidencePack/StudyPlan`, шаблоны, `resources.seed.json` на 18 приоритетных компетенций, генератор плана и проверка полноты.

### 9.6. Блок 6 — Progress & Roadmap Engine

- Вход: профиль, матрица, цель, локальные статусы `MatchSuggestion/EvidencePack/StudyPlan`; выход: `ProgressSnapshot`, `GapItem[]`, `NextAction[]`, `Alert[]`, `RoadmapView`.
- Логика: посчитать баллы только по `confirmed` (архивные/не найденные в матрице не считаются) → определить `earnedLevel` и `nextLevel` → разрывы по всем уровням и до активной цели → приоритизировать действия.
- Приоритеты `NextActions`: (1) явный приоритет цели/тимлида (сейчас AI Engineering); (2) ближайший не закрытый уровень (Trainee-гейт: 7 компетенций / 7 баллов); (3) готовность (`ready_for_review` → `needs_evidence` 1–2 пробела → `needs_study` → `not_started` → `blocked`); (4) отдача по баллам/кластерам; (5) долгие лиды поднимаются заранее (8408 — месяц использования, 8372 — 15 review, 8403 — 2 проекта).
- `Alert`: изменился порог при обновлении матрицы; подтверждённая компетенция стала `archived`; нет рабочего проекта (experience gap); не запущен долгий лид; отставание от контрольной точки roadmap.
- Текущие цифры (prod): approved Middle, earned «НЕ ОПРЕДЕЛЕН», next Trainee; main 0/128, add 7/42, eff 7/15; до Middle+ 87 компетенций (63+17+7); AI 11/32 балла, из них 4 на изучении.
- Правила: официальный прогресс только по `confirmed`; лидерство считаем, но на уровень не влияет; порог = сумме всех обязательных компетенций категории → показываем все как обязательные; снимки по версиям матрицы.
- Осталось: `calculateProgress`, `buildNextActions`, `Alerts`, CLI-дашборд.

### 9.7. Блок 7 — Review & Export

- MVP — CLI-команды: `progress`, `matrix import`, `task add/import`, `task list`, `match task <id>`, `match competence <id>`, `plan <competenceId>`, `pack <competenceId> <taskId>`, `submit <packId> --to ...`, `confirm/return <submissionId>`, `decide <suggestionId> accept|reject`.
- UI-экраны позже: дашборд, задачи, матчи по задаче, компетенции/пробелы, обратный поиск, план изучения, пакет доказательств, отправки, импорт матрицы.
- Решения пользователя (`Decision`) и подсказки матчера не меняют официальный прогресс; меняет только `confirmed` проверяющего.
- Пакет: версия-иммутабельный снимок (`packId`, версии матрицы/критериев, ревизия задачи, хэши артефактов); после `returned` комментарий → новые пробелы → новая версия пакета; после `confirmed` → пересчёт прогресса.
- Экспорт: Markdown (позже PDF) + готовый набор полей для переноса в карточку skill-matrix: Файлы (≤10, ≤25 МБ), Ссылки (URL + название), Комментарий к защите, История; автогенерация черновика комментария (2–5 предложений) с правкой пользователем; ручная отправка, без автопубликации.
- Осталось: CLI-команды MVP, `tasks.seed/decisions/submissions`, папка `packs/`, шаблон `EvidencePack`, обработка `returned`.

### 9.8. Блок 8 — LLM / Harness Adapter

- Единый интерфейс `LlmClient`: `scoreMatches`, `suggestStudy`, `summarizeResource`, `draftDefenseComment`. Остальные блоки не знают провайдера.
- Провайдеры: `mock` (тесты), `local` (закрытый контур), `gateway` (одобренный корпоративный шлюз), `deepseek_harness` (DeepSeek Harness). Конфиг через env: `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` (секрет окружения), `LLM_TEMPERATURE=0`, таймауты, ретраи, лимиты вызовов.
- **DeepSeek Harness V0.3.0-rc.3:** `rc` = Release Candidate, третий кандидат в релизы 0.3.0 — API/флаги могут меняться; подключаем через отдельный `DeepSeekHarnessProvider`, версию фиксируем в конфиге и `LlmRun`, проверяем контрактными тестами, feature detection, держим mock и детерминированный fallback; ожидаем обновления версии, не хардкодим флаги; при работе с инструментами — allowlist только чтение/поиск, никаких shell/git/write и destructive actions без подтверждения.
- `PromptRegistry`: версионируемые промпты (`id`, `version`, `system`, template, JSON schema, examples); версия входит в ключ кэша и в лог; для матчинга — жёсткий JSON-контракт из `criteria.seed.json`.
- Redaction/safety до вызова: только `work`; маскировать токены/пароли/`.env`/персональные данные; минимум данных (задача + 5 карточек); закрытые данные — только local/approved gateway.
- Кэш по `taskRevision + taskRawTextHash + criteriaVersion + matrixVersion + promptVersion + model + harnessVersion`.
- `LlmRun`: провайдер, модель, версия harness, promptId/promptVersion, inputHash, токены, latency, responseJson, результат валидации, дата.
- Guardrails: JSON Schema, только id из seed, проверка цитат по исходнику, проверка артефактов/метрик, нет авто-подтверждения; ошибка/таймаут/невалидный ответ → 1 retry → fallback на детерминированный матчер; пользователь видит «оценка без LLM».
- Сценарии LLM: матчинг (task + top-5 карточек), Learning Coach (запросы + выжимки только проверенных страниц; защита от prompt injection из веб-страниц), черновик комментария к защите.
- Если приложение станет рабочим проектом, `LlmRun`-логи, allowlist, конфигурация и проверки станут артефактами для AI-компетенций (8373, 8374, 8375, 8377, 8379, 8380, 8381).
- Осталось: `llmClient`, провайдеры `mock/local/gateway/deepseek_harness`, `PromptRegistry`, redaction, кэш, `LlmRun`, fallback, golden-set.

## 10. Взаимодействие блоков

### 10.1. Контракты и владение данными

| Блок | Отдаёт | Принимает | Владеет | Зависит от |
| --- | --- | --- | --- | --- |
| 1 Matrix & Criteria | `MatrixVersion`, `Competence[]`, `CriteriaCard[]`, `MatrixDiff` | файл матрицы, «применить/отклонить» | `matrix.seed`, версии, `criteria.seed` | — |
| 2 Profile & Goal | `Profile`, `Goal`, `ProgressSnapshot` | подтверждения, `MatrixApplied`, `GoalChanged` | `profile.seed`, `goal.seed` | 1 |
| 3 Ingestion | `TaskCard`, `Artifact[]` | задачи/артефакты из CLI/коннекторов | `tasks.seed` | — |
| 4 Matching | `MatchSuggestion[]` | `TaskCard`, `CriteriaCard[]`, `LlmClient` | кэш/логи матчей | 1, 3, 8 |
| 5 Evidence/Learning Coach | `EvidencePlan`, `EvidencePack`, `StudyPlan` | `MatchSuggestion`, `CriteriaCard`, `TaskCard`, `LlmClient` | планы, пакеты | 1, 3, 4, 8 |
| 6 Progress & Roadmap | `ProgressSnapshot`, `NextAction[]`, `Alert[]`, `RoadmapView` | `Profile`, `Goal`, `MatrixVersion`, локальные статусы | снимки прогресса | 1, 2, 5 |
| 7 Review & Export | `Decision`, `Submission`, экспорт, обновлённые задачи | результаты 4–6, действия пользователя | `decisions`, `submissions`, `packs/` | 3, 4, 5, 6 |
| 8 LLM Adapter | JSON + `LlmRun` | запросы 4/5/7 | `LlmRun`-логи, кэш LLM | внешний harness |

Зависимости однонаправленные, циклов нет. Блоки не читают и не изменяют файлы друг друга напрямую — только через интерфейсы/репозитории и оркестратор (use-case).

### 10.2. Синхронные вызовы (MVP)

```
CLI / UI → AppService (use-case)
  matchTask:     3.getTask → 1.getCriteria → 4.match → [8.scoreMatches] → 7.saveSuggestions
  buildPack:     4.getSuggestion → 1.getCriteria → 3.getTask → 5.buildPlan/buildPack → 7.export
  importMatrix:  1.import → diff → (confirm) → event MatrixApplied → 2/4/5/6 пересчёт
  submit/confirm:7.updateSubmission → (confirm) → 2.applyConfirmed → 6.recalculate → 7.nextActions
```

### 10.3. События (in-process на MVP, позже очередь)

| Событие | Публикует | Реагируют |
| --- | --- | --- |
| `MatrixImported/Applied` | 1 | 2 пересчёт; 5 флаги `needs_review`; 4 сброс кэша; 6 roadmap |
| `TaskAdded/Updated` | 3 | 4 пересчёт матчей; 5 обновление плана |
| `ArtifactAdded` | 3/7 | 4/5 перепроверка готовности |
| `SuggestionDecided` | 7 | 3/5 статус; калибровка 4 |
| `PackSent/Returned/Confirmed` | 7 | 6 пересчёт (только на `Confirmed`), 2 профиль |
| `GoalChanged` | 2 | 6 разрывы/roadmap |
| `StudyPlanUpdated` | 5 | 6 приоритеты |

### 10.4. Правила стыковки

- В каждом DTO — версии: `matrixVersion`, `criteriaVersion`, `taskRevision`, `promptVersion`, `harnessVersion`; устаревшие данные пересчитываются/отклоняются.
- Идемпотентность: `taskId`, sha матрицы, `packId`; повторный вызов не плодит дублей.
- Ошибка одного блока не роняет цепочку: LLM недоступна → 4 работает детерминированно, 8 пишет `LlmRun` с ошибкой; матрица при ошибке импорта не меняется.
- LLM не пишет в хранилища: только возвращает JSON через 8, валидируют и сохраняют 4/5/7.
- Синхронно — только то, что нужно пользователю сейчас (матч, пакет); пересчёты/кэш — по событиям или кнопке «пересчитать».

## 11. Факты по внешней системе skill-matrix (prod/dev)

- Prod API: `person/get_competences`, `person/get_levels`, `competence/find_by_specialization`, `specialization/get_levels`, `trusted/line_manager_knowledge`, `catalog/*`; dev использует те же.
- Dev-стенд (релиз от 15.12.2026) показал: поле `expired_at` («Актуальна до»), `artifacts` = «Полезные ресурсы», у персональной компетенции есть `urls[]`, `files[]` (`person/upload_file`/`file_download`), `description`, `reviewer_comment`, `planned_at`, `confirmed_at`; кнопка «Добавить компетенцию» с выбором уровня/уровня знания/срока/артефактов; права в `get_account` (`canAddCompetence`, `canChangeCompetence`, `canApproveCompetence`, `canApproveMatrix`).
- Словарь знаний в dev: «Готовится, изучает с нуля», «Знает, частые работы», «Знает, редкие работы», «Зачтено на Боевом проекте», «Зачтено на Pet-проекте». Pet-проект — отдельный статус; новые защиты по нашему правилу принимаются только по рабочим проектам.
- Полезные read-only эндпоинты: `competence/find_by_ids`, `person/find_with_roles`, `person/get_scores`, `person_competence/find`, `specialization/get_specs_by_person_id`, `report/excel_matrix_report`, `competence/download_excel_template`; write-эндпоинты (`person/add_competence`, `confirm_competence`, `reject_competence`, `update_competence`, `upload_file`) без явного решения и прав не использовать.
- Dev — песочница: профиль отличается (3 защищённые вместо 4, 2 на изучении, `current_scores_add=6`), есть тестовая компетенция 9911 с пустыми уровнями и те же расхождения кластеров, что в xlsx. Данные prod/dev не смешивать; у `tools/import-matrix.js` уже добавлены `isDraft` и `expiredAt`.
- Руководство пользователя — TFS Wiki `IT_Docs / ИС Матрица компетенций (развитие)`: внутренний источник для Learning Coach и уточнения правил.

## 12. Принятые решения

1. Приложение — личный помощник; компетенции не закрывает, автоподтверждения нет, прогресс меняют только подтверждения проверяющего.
2. Защита только на рабочих проектах; pet-проекты не засчитываются.
3. Приоритет закрытия — сначала AI-компетенции (11, 32 балла), затем гейт Trainee (7/7), затем остальное по roadmap.
4. Матрица версионируется; новая матрица загружается через `tools/import-matrix.js`, diff обязателен; защищённые компетенции по `id` сохраняются.
5. Материалы для защиты в официальной карточке: файлы (≤10, ≤25 МБ), ссылки (URL + название), комментарий к защите, история — наш `EvidencePack` повторяет этот формат.
6. Middle+ — текущая цель, не конечная; лестница уровней и цель настраиваемы.
7. LLM-провайдер — сменный адаптер (mock/local/gateway/deepseek_harness), LLM опциональна; без неё работает детерминированный матчер; версия провайдера фиксируется в логах.
8. Материалы для изучения — минимальный проверенный набор с контролем свежести/версии, лимитами объёма и практикой на рабочей задаче.
9. Стек зафиксирован: TypeScript 5.x strict ESM + Node.js 22+, CLI-first + JSON-файлы, Vitest; позже Fastify (сервер), React 19 + Vite (UI) с TypeScript и JSX в полном объёме (только функциональные компоненты, без классовых), Docker. Kubernetes не задача проекта (манифесты при деплое — от платформенной команды); приложение проектируется K8s-ready. Детали — `SYSTEM_DESIGN.md`.

## 13. Что уже зафиксировано в файлах

- `SMOLIN_COMPETENCIES.md` — профиль, 101 актуальная компетенция с критериями, roadmap до Middle+ по неделям, архивные компетенции.
- `matrix.seed.json` — каноническая матрица (101 актуальная, `isDraft`, `expiredAt`).
- `criteria.seed.json` и `CRITERIA_CATALOG.md` — 18 приоритетных карточек критериев (11 AI + 7 Trainee).
- `tools/import-matrix.js` — импорт новой матрицы XLSX/JSON, валидация, diff, канонизация.
- `tools/import-matrix.js` — импорт новой матрицы XLSX/JSON, валидация, diff, канонизация.
- `tools/generate_smolin_md.js`, `tools/generate_criteria_catalog.js` — генераторы документов из seed-файлов; `tools/middle_plus_roadmap.md` — исходник roadmap.
- `sources/prod/` — минимально необходимые выгрузки prod API для генераторов (содержат персональные данные — не публиковать в открытый репозиторий). Выгрузки dev-стенда и временные файлы Playwright после разбора удалены, выводы зафиксированы в разделе 11.
- `APP_SCHEME.md` — схема, блоки, логика, взаимодействие и решения.

## 14. Следующий этап

**Системный дизайн** (после утверждения логики): структура модулей/файлов, хранилище, CLI/UI, контракты, LLM-адаптер, безопасность, тесты, MVP-порядок реализации. Кандидаты на первые артефакты: `profile.seed.json`, `goal.seed.json`, `tasks.seed.json` + CLI `progress`/`match`/`pack`.

**Открытые вопросы (обдумать отдельно):** политика анонимизации и безопасности персональных данных/рабочих артефактов, хранение сырых выгрузок (`sources/`), правила редактирования перед LLM, доступ к корпоративному контуру. На первом шаге сырьё и локальные данные исключены из git через `.gitignore`.
