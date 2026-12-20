# Отчёт ревью

**Spec:** [spec.md](spec.md)  
**Дата:** 2026-12-19

## Archetypes

Archetypes: N/A

## Adversarial

Adversarial: ran `ses_d7373df73ffelh4OdhAUoaMJYN`

## Что проверяли

- diff vs `spec.md` §5–6; `resources.seed.json`, `core/learning`, CLI `study`, тесты; свежесть/TTL, практика, самопроверка.

## Находки

### Критичные

- нет.

### Важные

- нет открытых. Исправлено auto-fix:
  - `internal_docs` в приоритете сортировки ресурсов;
  - CLI `study` поддерживает `APP_NOW`; CLI-тесты детерминированы;
  - тест проверяет точное соответствие `selfCheck` вопросам карточки;
  - `CLAUDE.md` дополнен `APP_RESOURCES_PATH` и `APP_NOW`;
  - исправлены перепутанные ресурсы Git/DevTools (`8326`, `8328`); для AI-кластера в MVP используются базовые официальные root-документы (MCP/React), глубокая подборка — за рамками фазы.

### Мелкие

- нет.

## Deferred / cross-phase

- нет.

## Дополнения фазы

- [x] `architecture.md` — реализация соответствует контрактам `Resource`, `StudyPlan`, TTL и сортировке.

## Соответствие spec

- [x] §1 результат
- [x] §5 задачи
- [x] §6 auto-критерии — см. § Verify

## Cleanup (embedded)

- [x] Orphan files/CSS — нет
- [x] Imports — публичные швы через `index.ts`
- [x] Код вне §5 — временные seed-скрипты удалены
- [x] Файлы в каноничных путях проекта

## Delegation (embedded, optional)

- реализация: main agent; review: Task readonly `ses_d7373df73ffelh4OdhAUoaMJYN`; auto-fix: main agent.

## Auto-fix

- Исправлены 5 Warning; после исправлений `npm run typecheck` и `npm run test` — PASS (41 тест).

## Verify

- `npm run typecheck` — PASS
- `npm run test` — PASS (12 файлов, 41 тест)

## Вердикт

Утверждено
