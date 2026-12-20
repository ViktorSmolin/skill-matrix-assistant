# Отчёт ревью

**Spec:** [spec.md](spec.md)  
**Дата:** 2026-12-17

## Archetypes

Archetypes: N/A

## Adversarial

Adversarial: ran `ses_d7b03517effetqfkXuGX9lBtNf`

## Что проверяли

- diff vs `spec.md` §5–6;
- расчёт `calculateProgress` против `matrix.seed.json`, `profile.seed.json`, `goal.seed.json`;
- CLI-контракт JSON и текстового вывода;
- тесты и зависимости от игнорируемых файлов;
- границы `core`/`cli` и чистоту импортов.

## Находки

### Критичные

- нет.

### Важные

- нет открытых. В ходе ревью найдены и исправлены auto-fix:
  - тест `tests/matrix.test.ts` зависел от игнорируемого `sources/prod/spec_levels.json` — эталон порогов перенесён в тест;
  - `TRAINEE_GATE` не включал 7 недостающих компетенций «Эффективность», без которых порог Trainee (15) не закрыть — добавлены, тест проверяет 14 действий гейта;
  - дефолтные пути `matrix.seed.json` и профиля считались от `process.cwd()` — переведены на корень проекта от `import.meta.url` (с `APP_MATRIX_PATH`/`APP_DATA_DIR` override).

### Мелкие

- добавлен fallback-порядок `nextActions`, если в `goal.priorities` нет известных значений;
- агрегация `byCluster` по имени и глубокая валидация `competencies[].levels` — не блокируют фазу, запас на будущее.

## Deferred / cross-phase

- нет.

## Дополнения фазы

- [x] `architecture.md` — реализация соответствует: `core` не зависит от CLI; репозитории читают JSON; контракт JSON совпадает.

## Соответствие spec

- [x] §1 результат
- [x] §5 задачи
- [x] §6 auto-критерии — см. § Verify ниже

## Cleanup (embedded)

- [x] Orphan files/CSS — нет
- [x] Imports — публичные швы через `index.ts`, `export *` только в seam
- [x] Код вне §5 — нет
- [x] Файлы в каноничных путях проекта

## Delegation (embedded, optional)

- реализация: main agent; review: Task readonly `ses_d7b03517effetqfkXuGX9lBtNf`; auto-fix: main agent.

## Auto-fix

- Исправлены 3 Warning из ревью (см. § Важные): тест порогов без `sources/prod`, TRAINEE_GATE с эффективностью, дефолтные пути от корня проекта.
- `npm run typecheck` и `npm test` перезапущены после исправлений — PASS.

## Verify

- `npm run typecheck` — PASS
- `npm run test` — PASS (3 файла, 9 тестов)
- `npm run dev -- progress --json` — PASS (валидный JSON, значения по контракту)
- `npm run dev -- progress` — PASS (русский дашборд, приоритет AI → Trainee)

## Вердикт

Утверждено
