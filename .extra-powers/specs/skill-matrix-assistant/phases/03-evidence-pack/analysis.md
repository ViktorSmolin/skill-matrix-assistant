# Анализ

## Что уже есть

- `criteria.seed.json` с `taskChecklist`, `evidencePackage`, `questionsForApprover`, `source` (Описание/ККО/Индикатор), `notCounted`.
- `src/core/tasks` (задачи/артефакты и redaction), `src/core/criteria`, `src/core/matching` (`MatchSuggestion`, `matchTask`, `matchCompetence`), CLI `progress/task/match`.
- Нет: `EvidencePlan`, `EvidencePack`, CLI `plan`/`pack`.

## Источники контекста

| Источник | Путь | Заметки |
|----------|------|---------|
| Raw | `_raw/app-scheme.md` §9.5, 4.4 | Формат официальной карточки: файлы ≤10/≤25МБ, ссылки URL+название, комментарий, история |
| Raw | `_raw/system-design.md` §5, §12 | CLI `plan`/`pack`, DoD итерации 3 |
| Код | `src/core/matching/engine.ts`, `src/core/criteria/index.ts` | Готовый `MatchSuggestion` и карточка критерия |

## Точки интеграции

| Зона | Путь / модуль | Заметки |
|------|---------------|---------|
| Evidence | `src/core/evidence/index.ts` | `buildEvidencePlan`, `buildEvidencePack`, `formatEvidencePackMarkdown` |
| CLI | `src/cli/evidence.ts`, `src/cli/index.ts` | `plan <competenceId> <taskId> [--json]`, `pack <competenceId> <taskId> [--out <path>] [--json]` |
| Тесты | `tests/evidence.test.ts`, `tests/cli-evidence.test.ts` | Unit + CLI-смоук на фикстурах |

## Риски

- В `TaskCard` нет отдельных «файлов» без URL: файлы в пакете формируются из артефактов без URL, ссылки — из артефактов с URL; для MVP этого достаточно, загрузка файлов в skill-matrix — вне фазы.
- Черновик комментария детерминированный, без LLM; качество текста улучшит фаза 04.
- Нет open R* в `../../risks.md`.

## Сверка с risks.md

Нет open R*.

## Выводы для spec

- Добавить `core/evidence` с планом и пакетом по `MatchSuggestion` + карточке критерия + задаче.
- Добавить CLI `plan`/`pack` и обновить `CLAUDE.md`.
- Покрыть тестами: пункты чек-листа, действия по пробелам, ссылки с названиями, комментарий, Markdown-секции, сохранение файла.
