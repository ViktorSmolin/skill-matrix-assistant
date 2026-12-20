# Анализ

## Что уже есть

- `src/core/matching` — детерминированный `matchTask`/`matchTaskCompetence`, `MatchSuggestion`, top-5.
- `src/core/tasks/ingest.ts` — `redactText` (секреты).
- `src/core/criteria` — `CriteriaCard` с `source`, `criteria.questionsForApprover`, `notCounted`.
- CLI `progress`, `task`, `match`, `plan`, `pack`; тесты 25.
- Нет `core/llm`, промптов, провайдера, `LlmRun` и флага `--llm`.

## Источники контекста

| Источник | Путь | Заметки |
|----------|------|---------|
| Raw | `_raw/app-scheme.md` §9.8 | LlmClient, PromptRegistry, redaction, cache, LlmRun, DeepSeek Harness rc |
| Raw | `_raw/system-design.md` §1, §12 | Провайдеры/безопасность/DoD итерации 4 |
| Код | `src/core/matching/engine.ts`, `src/core/tasks/ingest.ts` | Кандидаты, цитаты, `redactText` |

## Точки интеграции

| Зона | Путь / модуль | Заметки |
|------|---------------|---------|
| LLM core | `src/core/llm/index.ts`, `src/core/llm/providers.ts` | PromptRegistry, валидатор, LlmRun, GatewayProvider |
| CLI | `src/cli/match.ts`, `src/cli/index.ts` | Флаг `match task <id> --llm [--json]`, ошибка при недоступной LLM |
| Тесты | `tests/llm.test.ts`, `tests/cli-llm.test.ts` | In-memory stub-провайдер только в тестах; без сети |

## Риски

- Внешняя сеть/ключи недоступны на машине разработки → тесты только с in-memory stub; реальный gateway проверяется контрактно без сетевых вызовов.
- Ответ LLM может содержать выдуманные цитаты/id → валидатор обязан отклонять, `scoreMatchesWithLlm` возвращает `ok:false`, CLI завершается ошибкой.
- В логах нельзя хранить секреты → в `LlmRun` сохраняем `inputHash`/redacted prompt markers, без API-ключа.
- Нет open R* в `../../risks.md`.

## Сверка с risks.md

Нет open R*.

## Выводы для spec

- Добавить `core/llm` с `PromptRegistry`, `GatewayProvider`, `createProvider`, валидатором, `LlmRun`.
- Подключить `match task --llm`: при отсутствии провайдера/ошибке/невалидном ответе — ненулевой exit и понятная ошибка, без fallback.
- Покрыть тестами успех, невалидный id/цитату, ошибку провайдера, redaction, лог и отсутствие LLM-конфига.
