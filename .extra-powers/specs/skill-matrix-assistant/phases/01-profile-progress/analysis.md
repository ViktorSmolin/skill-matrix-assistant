# Анализ

## Что уже есть

- Документы логики и дизайна: `README.md`, `APP_SCHEME.md`, `SYSTEM_DESIGN.md`, `CRITERIA_CATALOG.md`, `SMOLIN_COMPETENCIES.md`; в пакете — `_raw/readme.md`, `_raw/app-scheme.md`, `_raw/system-design.md`, `_raw/criteria-catalog.md`, `_raw/smolin-competencies.md`.
- Канонические данные: `matrix.seed.json` (101 актуальная компетенция, уровни, баллы, кластеры, категории, `isActual`, `isDraft`, `expiredAt`; блока `thresholds` пока нет), `criteria.seed.json` (18 приоритетных карточек).
- Локальные выгрузки в `sources/prod/`: `person_levels.json`, `competences.json`, `spec_levels.json`, `levels.json`, `cluster_types.json`, `person_find.json`, `specialization.json`, `knowledges.json`.
- Утилиты: `tools/import-matrix.js`, `tools/generate_criteria_catalog.js`, `tools/generate_smolin_md.js`, `tools/middle_plus_roadmap.md`.
- Extra Powers overlay и правила, `.gitignore`; git-репозиторий инициализирован пользователем 2026-12-17.
- Кода приложения ещё нет: нет `package.json`, `tsconfig.json`, `src/`, `tests/`.

## Источники контекста

| Источник | Запрос / путь | Заметки |
|----------|---------------|---------|
| Raw | `_raw/system-design.md` §1, §4, §8, §12 | Стек, схемы `profile.seed.json`/`goal.seed.json`, расчёт прогресса, DoD итерации 1 |
| Raw | `_raw/app-scheme.md` §9.2, §9.6 | Логика профиля/цели и прогресса, лестница уровней, NextActions |
| Raw | `_raw/smolin-competencies.md` §1–2 | Текущие цифры профиля и пороги уровней |
| Prod data | `sources/prod/spec_levels.json` | Пороги: основные 7/25/47/91/128/140, дополнительные 0/3/15/26/42/42, эффективность 15, лидерство 20 |
| Prod data | `sources/prod/person_levels.json` | Текущее: earned не определён, next Trainee, 0/7/0, remains main 7, missing 52 на approved |
| Prod data | `sources/prod/competences.json` | Подтверждённые: 538, 539, 544, 547; на изучении: 8375, 8374, 8377, 8379 |
| Канон | `matrix.seed.json`, `criteria.seed.json` | Категории/кластеры/уровни/баллы; приоритетные AI-компетенции |
| Qdrant | project collection `skill-matrix-assistant-docs` | Поиск даёт только документы проекта и правила, других спеков нет |

## Точки интеграции

| Зона | Путь / модуль | Заметки |
|------|---------------|---------|
| Матрица | `src/core/matrix/index.ts` | Загрузка `matrix.seed.json` (включая новые `thresholds`), выборка компетенций по id/категории/уровню |
| Профиль и цель | `src/core/profile/repository.ts` | Чтение `profile.seed.json` и `goal.seed.json` из `APP_DATA_DIR` (по умолчанию корень проекта) |
| Прогресс | `src/core/profile/progress.ts`, `src/core/profile/index.ts` | Чистая функция `calculateProgress(matrix, profile, goal)` |
| CLI | `src/cli/index.ts`, `src/cli/progress.ts` | Команда `progress` (текст и `--json`), тонкий адаптер над core |
| Тесты | `tests/progress.test.ts`, `tests/cli-progress.test.ts`, `tests/fixtures/` | Unit на расчёт и CLI-смоук на фикстурах |

## Паттерны

- Новый код по `SYSTEM_DESIGN.md`: `src/core` без зависимостей от CLI/HTTP/UI, `src/cli` — тонкий адаптер; публичные швы модулей через `index.ts` (пакет `typescript-node`).
- ESM (`"type": "module"`), TypeScript strict, относительные импорты с `.js` для NodeNext.
- JSON-хранилище через repository-интерфейсы; пути от `APP_DATA_DIR`/корня проекта, без абсолютных путей.
- Матрица — единственный источник порогов и баллов; профиль содержит только факты подтверждений/изучения и утверждённый уровень.

## Риски

- **Порогов нет в `matrix.seed.json`:** нужно добавить блок `thresholds` из `sources/prod/spec_levels.json` и покрыть тестом; иначе расчёт уровней захардкожен.
- **`profile.seed.json` в `.gitignore`:** тесты и CLI-смоук не должны зависеть от незакоммиченного файла — использовать `tests/fixtures/` и `APP_DATA_DIR`; локальный профиль создать отдельно.
- **Разница семантики `current_scores_add`:** API объединяет дополнительные и эффективность (7), а в матрице у них разные пороги; в прогрессе считаем категории раздельно (Дополнительные 0/42, Эффективность 7/15) и явно показываем это.
- **Доступность npm для dev-зависимостей** (`typescript`, `tsx`, `vitest`, `@types/node`): при недоступности реестра — STOP и согласование зеркала/пакета, без самовольной замены стека.
- **Нет open R\* в `../../risks.md`:** cross-phase риски не промоутим на этой фазе (решение пользователя: вопросы закрываем по ходу).

## Сверка с risks.md

Нет open R*.

## Выводы для spec

- Расширить `matrix.seed.json` блоком `thresholds` (по категориям и уровням) и загружать его в `src/core/matrix`.
- Создать `profile.seed.json` (локально) и `goal.seed.json` (цель Middle+, приоритеты AI → Trainee).
- Реализовать `calculateProgress`: баллы по категориям и уровням, earned/next/target, остаток до цели по категориям/кластерам/статусам, `NextActions`.
- CLI `progress` с человекочитаемым выводом и `--json`; тесты на фикстурах и smoke на реальных seed-файлах через `APP_DATA_DIR`.
- Обновить `CLAUDE.md` фактическими командами после появления `package.json`.
