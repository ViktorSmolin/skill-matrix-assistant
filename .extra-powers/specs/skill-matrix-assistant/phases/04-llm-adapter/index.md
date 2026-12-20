# Фаза 04 — LLM-адаптер

Канон стиля — 08-02. Инициатива: [../../index.md](../../index.md) · [../../context.md](../../context.md).

## Задача фазы

Добавить реальный сменный LLM-адаптер (OpenAI-совместимый gateway / approved harness / DeepSeek Harness) с реестром промптов, redaction, валидацией ответа и логами `LlmRun`. Без доступа к LLM команда `--llm` честно завершается ошибкой; mock-провайдера в продукте нет.

## Документы (всегда)

| Файл | Назначение |
|------|------------|
| [spec.md](spec.md) | Contract фазы |
| [purpose.md](purpose.md) | Зачем |
| [analysis.md](analysis.md) | Факты для агента |
| [architecture.md](architecture.md) | Модули, файлы, поток данных |
| [status.md](status.md) | Lifecycle |

## Дополнения

- [architecture.md](architecture.md) — `core/llm`, gateway-провайдер, CLI `match task --llm`.
