# Архитектура

**Фаза:** `01-profile-progress`  
**Spec:** [spec.md](spec.md)

## 1. Обзор

```mermaid
flowchart TD
  CLI["src/cli/index.ts (progress)"] --> ProfileRepo["core/profile/repository"]
  CLI --> Progress["core/profile/progress.calculateProgress"]
  CLI --> Matrix["core/matrix (load matrix.seed + thresholds)"]
  ProfileRepo --> Seeds["profile.seed.json / goal.seed.json (APP_DATA_DIR)"]
  Matrix --> MatrixSeed["matrix.seed.json (корень проекта или APP_MATRIX_PATH)"]
  Progress --> Matrix
  Progress --> ProfileRepo
```

`core` не знает про CLI; `cli` только читает аргументы, вызывает сервис и печатает результат.

Пути: профиль и цель читаются из `APP_DATA_DIR` (по умолчанию корень проекта); матрица — из `APP_MATRIX_PATH` (по умолчанию `matrix.seed.json` в корне проекта). Это позволяет тестам подставлять фикстуры профиля/цели, не копируя матрицу.

## 2. Дерево файлов

```text
NEW package.json
NEW tsconfig.json
NEW src/core/shared/types.ts
NEW src/core/shared/index.ts
NEW src/core/matrix/index.ts
NEW src/core/profile/repository.ts
NEW src/core/profile/progress.ts
NEW src/core/profile/index.ts
NEW src/cli/index.ts
NEW src/cli/progress.ts
NEW tests/matrix.test.ts
NEW tests/progress.test.ts
NEW tests/cli-progress.test.ts
NEW tests/fixtures/profile.seed.json
NEW tests/fixtures/goal.seed.json
MODIFIED matrix.seed.json            # + thresholds (из sources/prod/spec_levels.json)
NEW profile.example.json             # пример структуры (без персональных данных)
NEW profile.seed.json                # локально, в .gitignore
NEW goal.seed.json                   # цель Middle+ (в git)
MODIFIED CLAUDE.md                   # фактические команды Setup / Build & Test
```

## 3. Поток данных

```mermaid
sequenceDiagram
  participant U as Пользователь
  participant CLI as CLI progress
  participant Repo as profile repository
  participant Prog as ProgressService
  participant Mat as matrix store

  U->>CLI: npm run dev -- progress [--json]
  CLI->>Repo: load profile.seed.json + goal.seed.json (APP_DATA_DIR)
  CLI->>Mat: load matrix.seed.json (+ thresholds, APP_MATRIX_PATH)
  CLI->>Prog: calculateProgress(matrix, profile, goal)
  Prog-->>CLI: ProgressSnapshot (JSON-контракт ниже)
  CLI-->>U: дашборд (текст) или JSON
```

## 4. Контракт `ProgressSnapshot` (`--json`)

```json
{
  "approvedLevel": "Middle",
  "earnedLevel": "НЕ ОПРЕДЕЛЕН",
  "nextLevel": "Trainee",
  "targetLevel": "Middle+",
  "categories": [
    { "id": 1, "name": "Основные", "score": 0, "nextThreshold": 7, "targetThreshold": 128, "missing": 63 },
    { "id": 2, "name": "Дополнительные", "score": 0, "nextThreshold": 0, "targetThreshold": 42, "missing": 17 },
    { "id": 3, "name": "Эффективность", "score": 7, "nextThreshold": 15, "targetThreshold": 15, "missing": 7 },
    { "id": 4, "name": "Лидерство", "score": 0, "nextThreshold": 20, "targetThreshold": 20, "missing": 7, "affectsLevel": false }
  ],
  "missing": {
    "total": 87,
    "byCategory": { "Основные": 63, "Дополнительные": 17, "Эффективность": 7 },
    "byCluster": [{ "cluster": "AI Engineering", "total": 11, "studying": 4, "notStarted": 7 }],
    "byStatus": { "studying": 4, "not_started": 83 }
  },
  "nextActions": [
    { "competenceId": 8375, "priority": "AI_ENGINEERING_FIRST", "status": "studying", "points": 2, "cluster": "AI Engineering" }
  ],
  "alerts": ["Утверждённый уровень Middle отличается от заработанного НЕ ОПРЕДЕЛЕН"]
}
```

- `earnedLevel` — строка: `"НЕ ОПРЕДЕЛЕН"` или имя уровня.
- `missing` — объект; `total` = сумма по влияющим категориям до `targetLevel`; `byCategory` — по названиям категорий; `byCluster` — массив агрегатов; `byStatus` — `studying` / `not_started` по влияющим категориям.
- `nextActions` — массив; первые элементы — AI-компетенции на изучении (`8375, 8374, 8377, 8379`), затем остальные AI, затем гейт Trainee.
- `alerts` — массив строк; при расхождении approved/earned содержит предупреждение; может быть пустым.

## 5. Решения из spec

См. [spec.md §4](../spec.md): пороги в matrix seed; категории считаются раздельно; earned/next/target по лестнице уровней; лидерство не влияет на уровень; `APP_DATA_DIR`/`APP_MATRIX_PATH` для путей; цель настраиваемая.

## 6. Границы модели

Модель считает баллы по подтверждённым компетенциям и порогам текущей версии матрицы; «потенциал» (матчи, черновики пакетов, изучение) в официальные баллы не входит. Если в будущем порог категории перестанет равняться сумме всех компетенций, расчёт по явным порогам останется верным. Семантика гейта Эффективности/Дополнительных зафиксирована как раздельные пороги категорий; если прод-поведение окажется иным — уточним в следующей фазе без изменения формата JSON.
