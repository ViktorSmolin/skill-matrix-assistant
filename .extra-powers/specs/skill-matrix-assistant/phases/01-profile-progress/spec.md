# Спецификация

**Статус:** Approved  
<!-- Draft/Approved ≠ lifecycle; динамика — phase status.md -->
**Пакет:** `.extra-powers/specs/skill-matrix-assistant/`

**Стиль:** канон стиля — 08-02 «Стиль spec (фазы)» — [08-02](../../../../wiki/08-02-feature-packages.md).

**Уровень:** фаза — результат (§1), как делать (§4–5), проверка (§6), оценка трудозатрат (§7). Результат целиком — [../../context.md](../../context.md).

Ссылки: [index.md](index.md) · [purpose.md](purpose.md) · [analysis.md](analysis.md) · [architecture.md](architecture.md) · [status.md](status.md)

---

## 1. Результаты

- [x] В проекте есть рабочий каркас TypeScript (strict, ESM) + Node 22+ + Vitest: `npm run typecheck` и `npm test` проходят.
- [x] `matrix.seed.json` содержит блок `thresholds` по категориям и уровням, совпадающий с текущей матрицей.
- [x] Созданы локальный `profile.seed.json` (текущий профиль Смолина) и `goal.seed.json` (цель Middle+ с приоритетами AI → Trainee); пример структуры `profile.example.json` лежит в репозитории.
- [x] `calculateProgress(matrix, profile, goal)` возвращает снимок: earned/next/target, баллы и пороги по категориям, остаток до цели по категориям/кластерам/статусам, список следующих действий.
- [x] CLI `progress` печатает понятный дашборд на русском и поддерживает `--json`; на текущих seed-данных показывает: утверждён Middle, заработан не определён, следующий Trainee, цель Middle+, Основные 0/128, Дополнительные 0/42, Эффективность 7/15, осталось 87 компетенций до Middle+, первыми в очереди — 4 AI-компетенции на изучении.

## 2. Область

### Делаем

- Каркас проекта: `package.json`, `tsconfig.json`, структура `src/core`, `src/cli`, `tests/`, dev-зависимости `typescript`, `tsx`, `vitest`, `@types/node`.
- Пороги уровней в `matrix.seed.json` и их загрузка в `core/matrix`.
- Seed-файлы профиля/цели и репозиторий чтения JSON (путь через `APP_DATA_DIR`, по умолчанию корень проекта).
- Расчёт прогресса по лестнице уровней и восстановление списка пробелов/следующих действий.
- CLI `progress` с текстовым и JSON-выводом.
- Тесты core-логики и CLI-смоук на фикстурах; обновление `CLAUDE.md` реальными командами.

### Не делаем

- Матчинг задач, импорт задач, LLM, план изучения, пакет доказательств.
- Сервер, UI, Docker, коннекторы Azure/Git.
- Автоподтверждение компетенций и изменение официального прогресса из подсказок.
- Изменение схемы `criteria.seed.json` и пересборку каталога критериев.
- Сбор/конвертацию `sources/prod/` в рантайме приложения (кроме ручного источника значений на этапе подготовки seed).

## 3. Ограничения

- **Стек:** TypeScript 5.x strict ESM, Node.js 22+, Vitest; runtime-зависимостей у приложения нет.
- **Безопасность:** `profile.seed.json` и `sources/prod/` не коммитим; в фикстурах нет персональных данных; сетевых вызовов нет.
- **Производительность:** расчёт прогресса — линейный по числу компетенций матрицы; CLI отвечает меньше чем за секунду.
- **Совместимость:** Windows PowerShell и POSIX; пути через `node:path`, относительные импорты ESM с `.js`.

## 4. Решения

| Решение | Выбор | Почему |
|---------|-------|--------|
| Хранение MVP | JSON-файлы через repository-интерфейс | Быстро, прозрачно, позже заменяется SQLite/Postgres без изменения core |
| Источник порогов | Блок `thresholds` в `matrix.seed.json`, значения из `sources/prod/spec_levels.json` | Один источник правды с версией матрицы, без хардкода в коде |
| Категории прогресса | Основные, Дополнительные, Эффективность считаем раздельно; Лидерство показываем, но на earned/next не влияем | У категорий разные пороги; API объединяет доп+эффективность, но для управления целью нужны раздельные срезы |
| Лестница уровней | `earned` — максимальный уровень, где **каждая** влияющая категория (Основные, Дополнительные, Эффективность) ≥ своего порога на этом уровне; `next` — первый недостигнутый; `target` — из `goal.seed.json`. Для Trainee: основные ≥7, дополнительные ≥0, эффективность ≥15; для Middle+ — 128/42/15 | Соответствует лестнице Trainee → Senior и настраиваемой цели; пороги категорий сравниваются раздельно, лидерство не участвует |
| JSON-контракт | Поля `approvedLevel`, `earnedLevel` (строка «НЕ ОПРЕДЕЛЕН» или имя уровня), `nextLevel`, `targetLevel`, `categories[]` (`id/name/score/nextThreshold/targetThreshold/missing`), `missing{total,byCategory,byCluster,byStatus}`, `nextActions[]` (`competenceId/priority/status/points/cluster`), `alerts[]`; полный пример — в `architecture.md` §4 | Единый контракт для CLI, тестов и будущих фаз |
| Утверждённый уровень | Берётся из `profile.seed.json`, не вычисляется | Это внешний факт (SAP/приложение), он может расходиться с earned |
| Приоритеты действий | Из `goal.seed.json.priorities`: AI Engineering first, затем гейт Trainee; внутри — studying раньше not_started | Соответствует решению тимлида и roadmap |
| CLI-вывод | Человекочитаемый русский текст по умолчанию + `--json` для отладки/тестов; `APP_DATA_DIR` задаёт папку seed-файлов | Удобно пользователю и тестируемо без привязки к корню |
| Зависимости | Только dev-зависимости; runtime пустой | Простой деплой, меньше рисков и поверхности безопасности |

## 5. Задачи

- [ ] Создать каркас проекта: `package.json` (type module, скрипты `dev`, `typecheck`, `test`), `tsconfig.json` (strict, NodeNext, ES2022, `noEmit: true`, `include: ["src", "tests"]`, без `rootDir`), `src/core/shared/types.ts`, `src/core/shared/index.ts`, папку `tests/fixtures/`.
- [ ] Добавить блок `thresholds` в `matrix.seed.json` (по `categoryId` 1–4 и уровням Trainee…Senior из `sources/prod/spec_levels.json`); реализовать `src/core/matrix/index.ts`: загрузка/валидация матрицы и порогов (путь `APP_MATRIX_PATH` или `<корень проекта>/matrix.seed.json`), выборки компетенции по id, категории, уровню; тест `tests/matrix.test.ts`.
- [ ] Завести `profile.seed.json` (локально, из текущих данных: approved Middle, confirmed 538/539/544/547, studying 8375/8374/8377/8379, matrixVersion `2026-12-11`), `profile.example.json` (обезличенный пример структуры) и `goal.seed.json` (targetLevel Middle+, status active, priorities `AI_ENGINEERING_FIRST`, `TRAINEE_GATE`, milestones Trainee…Middle+); реализовать `src/core/profile/repository.ts` с чтением `profile.seed.json`/`goal.seed.json` из `APP_DATA_DIR` (по умолчанию корень проекта).
- [ ] Реализовать `src/core/profile/progress.ts` и `src/core/profile/index.ts`: баллы по категориям и уровням только по `confirmed`, earned/next/target по порогам, остаток до цели (`missing` с `total`, `byCategory`, `byCluster`, `byStatus`), `alerts` (например, расхождение approved/earned), `nextActions` по приоритетам (AI studying первыми, затем остальные AI, затем Trainee-гейт); JSON-контракт — `architecture.md` §4.
- [ ] Реализовать CLI `progress` в `src/cli/index.ts` и `src/cli/progress.ts`: разбор команды и `--json`, русский дашборд с блоками «Утверждён / Заработан / Следующий / Цель», категориями `X / Y`, остатком до цели и списком ближайших действий; подключить скрипт `dev` → `tsx src/cli/index.ts`.
- [ ] Написать unit-тесты `tests/progress.test.ts` (пороги, уровни, баллы, missing.total 87, byCluster/byStatus, alerts, приоритет AI studying) и CLI-смоук `tests/cli-progress.test.ts` (фикстуры `tests/fixtures/profile.seed.json` и `tests/fixtures/goal.seed.json` через `APP_DATA_DIR`, матрица — проектная `matrix.seed.json`; JSON-парсинг и проверка ключевых полей/строк); цель — `npm test` и `npm run typecheck` зелёные.
- [ ] Обновить `CLAUDE.md` раздел Setup / Build & Test фактическими командами (`npm install`, `npm run dev -- progress`, `npm run typecheck`, `npm test`) после появления `package.json`.

## 6. Проверка

```bash
npm install
npm run typecheck
npm test
npm run dev -- progress
npm run dev -- progress --json
```

### Критерии приёмки

- [ ] [auto] `npm run typecheck` завершается с кодом 0.
- [ ] [auto] `npm test` проходит: тесты `matrix`, `progress`, CLI-смоук зелёные; в тесте прогресса на фикстурах проверяются earned/next/target, суммы по категориям и количество оставшихся компетенций.
- [ ] [auto] `npm run dev -- progress --json` возвращает валидный JSON по контракту `architecture.md` §4: `approvedLevel`, `earnedLevel`, `nextLevel`, `targetLevel`, `categories[]`, `missing` (`total`, `byCategory`, `byCluster`, `byStatus`), `nextActions[]`, `alerts[]`; значения на текущих seed-файлах: approved `Middle`, earned `НЕ ОПРЕДЕЛЕН`, next `Trainee`, target `Middle+`, категории Основные 0/128, Дополнительные 0/42, Эффективность 7/15, missing.total = 87, missing.byStatus = {studying: 4, not_started: 83}, missing.byCluster содержит AI Engineering (total 11, studying 4, notStarted 7); `alerts` не пуст (расхождение approved/earned).
- [ ] [auto] `npm run dev -- progress` содержит строки: «Утверждён: Middle», «Заработан: НЕ ОПРЕДЕЛЕН», «Следующий: Trainee», «Цель: Middle+», «Основные: 0 / 128», «Дополнительные: 0 / 42», «Эффективность: 7 / 15», «Осталось до Middle+: 87»; в списке ближайших действий первыми идут 8375, 8374, 8377, 8379.
- [ ] [auto] `npm test` включает тест матрицы (пороги 1–4 категорий совпадают с `sources/prod/spec_levels.json`), тест расчёта прогресса (лестница уровней, раздельные пороги категорий, missing 87, byCluster/byStatus, alerts, порядок AI studying) и CLI-смоук через `APP_DATA_DIR=tests/fixtures`.
- [ ] [auto] В `package.json` нет runtime-зависимостей (`dependencies` отсутствует или пустой); `profile.seed.json` не добавлен в git-индекс (игнорируется `.gitignore`).

## 7. Оценка трудозатрат

- **Ручная разработка (оценка), часы:** 12
- **Кто оценивал:** агент (plan-phase)

---

## Дополнения

| Файл | Нужен | Статус |
|------|-------|--------|
| [questions.md](questions.md) | нет | — |
| [architecture.md](architecture.md) | да | создан |
| [frontend.md](frontend.md) | нет | — |
| [review.md](review.md) | после review | — |

Канон: `.extra-powers/specs/_template/_supplements/`
