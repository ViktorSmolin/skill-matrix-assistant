# Ручная проверка

**Spec:** [spec.md](spec.md) §6  
**Сессия:** [test-session.md](test-session.md)  
**Статус прогона:** выполнен · **1/1** PASS

## Содержание

- [Уже проверено агентом](#уже-проверено-агентом)
- [Подготовка окружения](#подготовка-окружения)
- [Тест-кейсы](#тест-кейсы)
  - [TC-01 · StudyPlan и CLI study](#tc-01--studyplan-и-cli-study)
- [Итог прогона](#итог-прогона)

## Уже проверено агентом

- `npm run typecheck`, `npm run test` (12 файлов, 41 тест) — см. [review.md](review.md) § Verify.

## Подготовка окружения

**Агент:**

1. `npm run typecheck`, `npm run test`.

**Тестовые данные:**

1. `resources.seed.json`, `criteria.seed.json`, `tests/fixtures/`; CLI-тест с `APP_NOW=2026-12-19`.

**Пользователь:**

1. Ничего запускать не требуется — проверка локальная, agent-only.

## Тест-кейсы

### TC-01 · StudyPlan и CLI study

**Связь:** §6  
**Режим:** agent

**Агент:**

1. `npm run typecheck` → exit 0.
2. `npm run test` → 41/41 PASS, включая `tests/learning.test.ts` и `tests/cli-study.test.ts`.

**Ожидание:** план 8375 содержит 4–5 понятий, 2–3 свежих ресурса, практику и самопроверку; просроченные ресурсы отсекаются; CLI `study 8375 --json` / текст работают, неизвестный id даёт ошибку.

**Результат:** PASS

---

## Итог прогона

| ID | Кейс | PASS | FAIL | N/A |
|----|------|:----:|:----:|:---:|
| TC-01 | StudyPlan и CLI study | ✅ | | |
