# Анализ

## Что уже есть

- `matrix.seed.json` (101 компетенция + thresholds), `criteria.seed.json` (18 приоритетных карточек с `candidateTaskSignals`, `taskChecklist`, `evidencePackage`, `criterionType`, `threshold`, `appContract`).
- Каркас `src/core/shared`, `src/core/matrix`, `src/core/profile`, `src/cli`; CLI `progress`.
- `tests/` с Vitest и фикстурами; `APP_DATA_DIR`/`APP_MATRIX_PATH`.
- Нет: хранилища задач, загрузчика критериев, матчера и CLI `task`/`match`.

## Источники контекста

| Источник | Запрос / путь | Заметки |
|----------|---------------|---------|
| Raw | `_raw/system-design.md` §4, §5, §7 | `TaskCard`, `MatchSuggestion`, CLI-команды, детерминированный матчинг |
| Raw | `_raw/app-scheme.md` §9.3, §9.4, §10 | Логика Ingestion, Matching Engine, контракты блоков |
| Канон | `criteria.seed.json` | 18 карточек, `candidateTaskSignals`, `appContract` |
| Qdrant | project collection | других спеков и похожих модулей нет |

## Точки интеграции

| Зона | Путь / модуль | Заметки |
|------|---------------|---------|
| Критерии | `src/core/criteria/index.ts` | Загрузка `criteria.seed.json` (root или `APP_CRITERIA_PATH`), поиск по id, список карточек |
| Задачи | `src/core/tasks/store.ts`, `src/core/tasks/ingest.ts`, `src/core/tasks/index.ts` | `tasks.seed.json` в `APP_DATA_DIR`; импорт, валидация, redaction, upsert по `taskId` |
| Матчинг | `src/core/matching/engine.ts`, `src/core/matching/index.ts` | `matchTask`, `matchCompetence`, скоринг и валидатор |
| CLI | `src/cli/index.ts`, `src/cli/tasks.ts`, `src/cli/match.ts` | `task import/list`, `match task/competence` (текст и `--json`) |
| Тесты | `tests/tasks.test.ts`, `tests/matching.test.ts`, `tests/cli-matching.test.ts`, `tests/fixtures/tasks.seed.json` | Не зависеть от `sources/prod` |

## Паттерны

- `core` без CLI/HTTP; публичные швы `index.ts`; ESM-импорты с `.js`.
- JSON-репозитории; `APP_DATA_DIR`/`APP_CRITERIA_PATH` override.
- Redaction до сохранения/матчинга; pet-задачи отклоняются при импорте и матчинге.

## Риски

- Механический матчинг без LLM может давать ложные совпадения → жёсткое правило: `ready_for_review` только при полном покрытии чек-листа и всех ожидаемых артефактов, иначе `needs_evidence`.
- Русская морфология в чек-листах: словарь сравнения упрощённый (стемминг-минимум/подстроки сигналов) — покрываем тестами на фикстурах, точность улучшим LLM в фазе 04.
- `tasks.seed.json` в `.gitignore` — тесты используют `APP_DATA_DIR` с временной/фикстурной папкой.
- Нет open R* в `../../risks.md`.

## Сверка с risks.md

Нет open R*.

## Выводы для spec

- Добавить `criteria`-загрузчик и `tasks`-хранилище/ingestion с redaction и work/pet фильтром.
- Реализовать детерминированный `matchTask` (retrieval по сигналам, чек-лист/артефакты/метрика, confidence, verdict) и `matchCompetence`.
- Добавить CLI `task import/list`, `match task/competence` с `--json`; обновить `CLAUDE.md`.
- Покрыть тестами: pet rejected, секреты маскируются, `ready_for_review` только с полным пакетом, обратный поиск сортирует ready раньше needs.
