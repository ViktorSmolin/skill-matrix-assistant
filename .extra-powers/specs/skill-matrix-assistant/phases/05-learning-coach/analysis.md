# Анализ

## Что уже есть

- `criteria.seed.json` (18 карточек с `taskChecklist`, `evidencePackage`, `questionsForApprover`, `source`, `candidateTaskSignals`, `threshold`).
- `src/core/criteria`, `src/core/tasks`, `src/core/matching`, `src/core/evidence`, `src/core/llm`, CLI `progress/task/match/plan/pack`.
- Нет `resources.seed.json`, `core/learning`, CLI `study`.

## Источники контекста

| Источник | Путь | Заметки |
|----------|------|---------|
| Raw | `_raw/app-scheme.md` §9.5 | StudyPlan, 3–5 понятий, 2–3 материала, лимиты, свежесть/TTL |
| Raw | `_raw/system-design.md` §12 | DoD итерации 5 |
| Код | `src/core/criteria/index.ts` | Карточки критериев — источник понятий/вопроса/артефакта |

## Точки интеграции

| Зона | Путь / модуль | Заметки |
|------|---------------|---------|
| Learning | `src/core/learning/index.ts` | `loadResourcesSeed`, `isResourceFresh`, `buildStudyPlan`, `formatStudyPlanText` |
| Seed | `resources.seed.json` | Материалы для 18 приоритетных компетенций: title, url, sourceType, concepts, verifiedAt, ttlDays |
| CLI | `src/cli/index.ts`, `src/cli/study.ts` | `study <competenceId> [--json]` |
| Тесты | `tests/learning.test.ts`, `tests/cli-study.test.ts` | Свежесть/TTL, формат плана, ошибки |

## Риски

- Материалы в seed могут устареть/быть неполными → TTL + `expiresAt`, просроченные не попадают; при отсутствии свежих план показывает `resources: []` и пометку «нет свежих материалов».
- Ссылки в seed — официальные root-разделы (MDN, react.dev, Chrome DevTools, ESLint, TypeScript, git-scm); глубокие ссылки не выдумываем.
- Нет open R* в `../../risks.md`.

## Сверка с risks.md

Нет open R*.

## Выводы для spec

- Добавить `resources.seed.json` для 18 приоритетных компетенций и `core/learning` с планом и TTL-фильтром.
- CLI `study` (текст/JSON), тесты на понятия, ресурсы, свежесть, практику, самопроверку и ошибку неизвестной компетенции.
