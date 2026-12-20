# Сервер и Docker

Фаза `06-server-docker`: HTTP API на Fastify поверх готового `src/core` и запуск в Docker с сохранением данных в volume.

Инициатива: [../../index.md](../../index.md) · [../../context.md](../../context.md).

## Задача фазы

Сделать помощник доступным как HTTP-сервис: health/ready, прогресс, критерии, задачи, матчи, доказательства и планы изучения. Подготовить multi-stage Docker-образ и compose с volume данных, чтобы приложение можно было запустить локально и в корпоративном контуре.

## Документы (всегда)

| Файл | Назначение |
|------|------------|
| [spec.md](spec.md) | Contract фазы |
| [purpose.md](purpose.md) | Зачем (проверка цели пользователем) |
| [analysis.md](analysis.md) | Факты для агента |
| [status.md](status.md) | Lifecycle |
| [../../roadmap.md](../../roadmap.md) | Roadmap |

## Дополнения

| Файл | Назначение |
|------|------------|
| [architecture.md](architecture.md) | Границы сервера, контракты API и поток данных |

Канон: `_template/_supplements/`.
