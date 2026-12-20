# SYSTEM_DESIGN — MVP «Skill Matrix Assistant»

> Baseline-документ для «строителей» (себя-архитектора). Логика блоков — в `APP_SCHEME.md`. Здесь — как это собирается в код. После подключения Extra Powers канонические контракты фаз переедут в `.extra-powers/specs/...`, а этот файл останется в `_raw` как исходник.

## 1. Зафиксированный стек

| Слой | Решение | Статус |
| --- | --- | --- |
| Язык | **TypeScript 5.x, strict, ESM** | зафиксировано |
| Runtime | **Node.js 22+** | зафиксировано |
| MVP-интерфейс | **CLI** (без веб-UI) | зафиксировано |
| Хранилище MVP | **JSON-файлы** через repository-интерфейсы | зафиксировано |
| Тесты | **Vitest** | зафиксировано |
| Зависимости MVP | минимум: `typescript`, `tsx`, `vitest` (dev); runtime-зависимостей нет | зафиксировано |
| Сервер (позже) | **Fastify** (Node HTTP API/BFF) в отдельном контейнере | план |
| UI (позже) | **React 19 + Vite** | план |
| Хранилище (позже) | SQLite или Postgres за теми же репозиториями | план |
| Упаковка | **Docker** (multi-stage, non-root, `/health`), локально `docker compose` | план |
| Kubernetes / OpenShift | не задача проекта; манифесты — от платформенной команды, приложение K8s-ready | не сейчас |
| LLM | сменный адаптер: `mock` / `deterministic` → `DeepSeek Harness` / approved gateway | позже |
| Правила кода | пакет знаний Extra Powers `typescript-node`; позже `frontend-web` | после `/expo-init` |

### Почему TypeScript/Node

- один язык для core, CLI, сервера и UI (React/TS);
- типизация контрактов между блоками;
- совместимость с `typescript-node` (ESM, `index.ts` seams, Vitest);
- достаточно для Docker/сервера; Kubernetes не требуется.

## 2. Структура проекта (план)

```
src/
  core/                    # 8 блоков логики, без привязки к CLI/HTTP/UI
    matrix/                # Matrix & Criteria Store
    profile/               # Profile & Goal
    tasks/                 # Task & Evidence Ingestion
    matching/              # Matching Engine
    evidence/              # Evidence / Learning Coach (MVP: Evidence Coach)
    progress/              # Progress & Roadmap Engine
    review/                # Review & Export
    llm/                   # LLM / Harness Adapter (позже)
    shared/                # типы, ошибки, utils, redaction
  cli/                     # MVP: тонкий адаптер (парсинг аргументов, вывод)
    index.ts
  server/                  # позже: Fastify API, /health, статика
web/                       # позже: React 19 + Vite
tests/                     # unit + fixtures + golden-set (анонимизированные)
matrix.seed.json           # матрица (в git)
criteria.seed.json         # критерии 18 приоритетных (в git)
profile.seed.json          # локально, в .gitignore
goal.seed.json             # цель (локально/или в git — решить при реализации)
tasks.seed.json            # рабочее хранилище задач, в .gitignore
decisions.json             # локально, в .gitignore
submissions.json           # локально, в .gitignore
packs/                     # готовые пакеты доказательств, в .gitignore
llm-runs/                  # логи LLM, в .gitignore
tools/                     # существующие утилиты (импорт матрицы, генераторы)
sources/prod/              # сырые выгрузки (в .gitignore)
```

Правило: бизнес-логика только в `src/core`; CLI/сервер/UI — тонкие адаптеры. Блоки не читают файлы друг друга напрямую — только через репозитории и use-case-оркестратор.

## 3. Конфигурация и зависимости

- `package.json`: `"type": "module"`, скрипты `dev`, `build`, `test`, `typecheck`.
- `tsconfig.json`: `strict: true`, `module: NodeNext`, `target: ES2022`, `outDir: dist`, `rootDir: src`.
- Запуск CLI в разработке: `tsx src/cli/index.ts ...`; сборка: `tsc` → `node dist/cli/index.js`.
- Внешние env: `APP_DATA_DIR` (папка локальных данных, по умолчанию корень проекта), `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` (только для будущего адаптера).
- Никаких абсолютных путей в коде; пути считаются от `APP_DATA_DIR`/корня проекта.

## 4. Контракты данных (MVP)

### `profile.seed.json`

```json
{
  "schemaVersion": "1.0.0",
  "person": { "id": 580, "name": "СМОЛИН ВИКТОР АЛЕКСАНДРОВИЧ", "specialization": "PRG.FRNT", "specId": 28 },
  "approvedLevel": "Middle",
  "approvedBy": null,
  "confirmed": [
    { "competenceId": 538, "knowledge": "Знает, частые работы", "confirmedAt": "2024-09-19" }
  ],
  "studying": [
    { "competenceId": 8375, "knowledge": "Готовится, изучает с нуля", "addedAt": "2026-12-16" }
  ],
  "matrixVersion": "2026-12-11",
  "updatedAt": "2026-12-17"
}
```

### `goal.seed.json`

```json
{
  "schemaVersion": "1.0.0",
  "targetLevel": "Middle+",
  "status": "active",
  "horizonWeeks": 26,
  "priorities": ["AI_ENGINEERING_FIRST", "TRAINEE_GATE"],
  "milestones": ["Trainee", "Junior", "Junior+", "Middle", "Middle+"],
  "createdAt": "2026-12-16"
}
```

### `tasks.seed.json`

```json
{
  "schemaVersion": "1.0.0",
  "tasks": [
    {
      "taskId": "AB#12345",
      "source": "manual",
      "project": "рабочий проект",
      "projectType": "work",
      "title": "Оптимизировать фильтр заявок",
      "description": "...",
      "acceptanceCriteria": ["..."],
      "url": "https://...",
      "artifacts": [
        { "type": "pr", "url": "https://.../pull/456", "label": "PR #456", "summary": "..." }
      ],
      "rawText": "...",
      "qualityFlags": { "hasAC": true, "hasArtifacts": true, "secretsDetected": false },
      "revision": 1,
      "createdAt": "...",
      "updatedAt": "..."
    }
  ]
}
```

### `MatchSuggestion` (внутренний контракт)

```json
{
  "taskId": "AB#12345",
  "competenceId": 8331,
  "verdict": "needs_evidence",
  "confidence": 72,
  "matchedCriteria": ["..."],
  "missingEvidence": ["..."],
  "evidenceQuotes": ["..."],
  "recommendedArtifacts": ["..."],
  "criteriaVersion": "criteria.seed.json@1.0.0",
  "matrixVersion": "2026-12-11"
}
```

### `EvidencePack` (Markdown/JSON для проверяющего)

Секции: `files[]` (≤10, ≤25 МБ), `links[]` (`title`, `url`), `defenseComment`, `history[]`, `criteriaChecklist` (пункт → файл/ссылка), формулировки матрицы дословно, `questionsForApprover`.

## 5. CLI MVP

| Команда | Назначение |
| --- | --- |
| `skill-matrix progress` | Дашборд: earned/next/target, баллы по категориям, остаток до цели, next actions, alerts |
| `skill-matrix task import --file <json>` | Импорт/merge задач в `tasks.seed.json` (идемпотентно по `taskId`) |
| `skill-matrix task list` | Список задач и статусов |
| `skill-matrix match task <taskId>` | Кандидаты-компетенции для задачи (`MatchSuggestion[]`) |
| `skill-matrix match competence <id>` | Обратный поиск: задачи под компетенцию |
| `skill-matrix plan <competenceId>` | `EvidencePlan`: что добрать / что изучить |
| `skill-matrix pack <competenceId> <taskId> [--out <path>]` | Собрать `EvidencePack` в Markdown/JSON |

Формат вывода — человекочитаемый в консоль + опционально JSON (`--json`) для отладки/автоматизации.

## 6. Модульные интерфейсы (ориентир)

```ts
// repository interfaces — в src/core/shared или по блокам
interface CriteriaRepo {
  getMatrixVersion(): Promise<MatrixVersion>;
  getCriteria(): Promise<CriteriaCard[]>;
  getCompetence(id: number): Promise<Competence | undefined>;
}
interface TaskRepo {
  list(filter?: { projectType?: "work" }): Promise<TaskCard[]>;
  get(taskId: string): Promise<TaskCard | undefined>;
  upsert(task: TaskCard): Promise<void>;
}
interface ProfileRepo {
  getProfile(): Promise<Profile>;
  getGoal(): Promise<Goal>;
  saveSnapshot(snapshot: ProgressSnapshot): Promise<void>;
}
```

Сервисы: `ProgressService`, `TaskIngestionService`, `MatchingService`, `EvidenceService`, `ReviewService`; `AppService`/use-cases связывают их для CLI.

## 7. Матчинг MVP (детерминированный)

1. Загрузить `criteria.seed.json` (18 приоритетных) и `TaskCard`.
2. Отфильтровать: `projectType === "work"`, есть `title`/`description`.
3. Retrieval: нормализовать текст задачи (`title + description + acceptanceCriteria + artifact summaries + rawText`), сравнить с `candidateTaskSignals`, названием компетенции, описанием, индикатором; top-5 кандидатов.
4. Для каждого кандидата:
   - покрытие чек-листа: эвристики по ключевым словам/наличию артефактов;
   - обязательные артефакты: проверить `artifact.type` против `evidencePackage` (например, `spec`, `pr`, `ci`, `test_report`);
   - метрики/пороги: если в `threshold` есть числа/проценты — извлечь из текста; нет числа → `missingEvidence`;
   - `notCounted` — исключить pet/запрещённые случаи.
5. `confidence` по формуле Блока 4; `ready_for_review` только при ≥75 и полном покрытии обязательных артефактов и чек-листа; иначе `needs_evidence`/`not_match`.
6. Сохранять версию критериев/матрицы; кэш по хэшу.

LLM-адаптер подключается позже как улучшение формулировок, результат валидируется теми же правилами; при недоступности — детерминированный путь.

## 8. Прогресс MVP

- Баллы: суммы по `confirmed` компетенциям из профиля, сопоставленным с текущей `matrix.seed.json` (по `id`).
- Уровни: лестница `Trainee → Junior → Junior+ → Middle → Middle+ → Senior`; earned/next/target; пороги по категориям из матрицы/`person_levels` (main/add/eff; leadership не влияет).
- Пробелы: обязательные компетенции до `goal.targetLevel` минус `confirmed`, разбивка по кластерам/статусам.
- NextActions: приоритеты из `goal.priorities` (AI первыми), затем ближайший гейт, затем готовность (`ready_for_review`/`needs_evidence`), затем отдача.
- Данные профиля MVP: вручную/скриптом из `sources/prod` (или из `SMOLIN_COMPETENCIES.md` цифр) в `profile.seed.json` — без онлайн-интеграции.

## 9. Тестирование

- `vitest` unit-тесты: нормализация/redaction, retrieval, скоринг, валидатор, progress-калькулятор, генератор `EvidencePack`.
- Fixtures: 2–3 анонимизированные задачи (не из `sources/prod`), 2–3 критерия.
- Golden-set: 20–30 реальных задач локально (не в git) → ручная оценка precision@3 и «0 ложных `ready_for_review`».
- Smoke CLI: `progress`, `match task`, `pack` на fixtures.

## 10. Безопасность и анонимность (MVP)

- `.gitignore`: `sources/prod/`, `profile.seed.json`, `tasks.seed.json`, `decisions.json`, `submissions.json`, `packs/`, `llm-runs/`, `.env*`.
- Redaction перед сохранением/матчингом/LLM: токены, пароли, `.env`, `Authorization`, ключи, персональные данные.
- Только `projectType === "work"`; pet-проекты отклоняются.
- LLM (позже) только через адаптер; ключи из env; закрытые данные — только локальный/approved контур.
- Сырые выгрузки `sources/prod/` не публикуются; тестовые fixtures — обезличенные.

## 11. Docker и сервер (позже, но закладываем)

- `Dockerfile`: multi-stage (`node:22-alpine` или корпоративный base), `npm ci`, build, non-root user, `EXPOSE`, `CMD`.
- `docker-compose.yml`: `api` + volume для `data/`; env через `.env`.
- Сервер: Fastify, `/health`/`/ready`, логи в stdout, graceful shutdown; бизнес-логика та же `src/core`.
- K8s/OpenShift: не делаем сейчас; приложение готово к запуску в контейнере.

## 12. Порядок реализации MVP

| Итерация | Содержание | DoD |
| --- | --- | --- |
| 1 | Каркас TS/ESM/Vitest, `profile.seed.json`, `goal.seed.json`, `ProgressService`, CLI `progress` | `progress` показывает earned/next/target, баллы, 87 оставшихся, приоритеты AI/Trainee |
| 2 | `tasks.seed.json`, импорт JSON, валидатор, redaction, `MatchingService` (детерминированный), CLI `task import/list`, `match task/competence` | На 3+ fixtures и затем на реальных задачах выдаются корректные `MatchSuggestion` без ложных `ready_for_review` |
| 3 | `EvidenceService`, `EvidencePlan`, `EvidencePack` (файлы/ссылки/комментарий/чек-лист), CLI `plan`, `pack` | Пакет в Markdown готов к переносу в skill-matrix; все проверки полноты работают |
| 4 | `LlmClient` + `mock` (и позже DeepSeek Harness/approved), `PromptRegistry`, `LlmRun`, кэш, fallback | Включение LLM не ломает контракт; без LLM всё работает |
| 5 | `StudyPlan`, `resources.seed.json` на 18 приоритетных, свежесть/TTL | `plan` для knowledge-gap выдаёт 3–5 понятий, 2–3 проверенных ресурса, практику |
| Позже | Fastify API, React/Vite UI, коннекторы Azure/Git, Docker | По мере необходимости |

## 13. Принятые решения (стек)

1. TypeScript + Node.js 22+ (ESM, strict) — зафиксировано.
2. CLI-first + JSON-файлы; без веб-UI, БД и внешних коннекторов на MVP.
3. Core-логика отдельно от CLI/сервера/UI; репозитории абстрагируют хранилище.
4. Тесты — Vitest; dev-зависимости минимальны; runtime-зависимостей на MVP нет.
5. Сервер — Fastify позже; UI — React 19 + Vite позже; Docker — да; Kubernetes — не сейчас.
6. LLM — опциональный сменный адаптер позже; сначала детерминированный матчер.
7. После `/expo-init` ставим пакет знаний `typescript-node`; `frontend-web` — с UI.
