# Отчёт ревью

**Spec:** [../spec.md](../spec.md)  
**Дата:** YYYY-MM-DD

## Archetypes

<!-- A1 / A2 / A3 / A4 из review-archetypes.md или N/A -->
Archetypes: N/A

## Adversarial

<!-- adversarial-diary-without-leftover-tokens (sot) -->
<!-- После Task заменить pending → ran и добавить agent `<id>`. Не сеять успех. -->
Adversarial: pending

## Что проверяли

- diff vs spec.md §5–6
- …

## Находки

### Критичные

- …

### Важные

- …

### Мелкие

- …

## Deferred / cross-phase

<!-- Out-of-scope / future phase — не Suggestion «на потом»; ссылка → ../../risks.md R* -->
<!-- Embedded execute: Step 5b post-execute-pipeline. In-scope gaps — auto-fix или § Важные выше. -->

- …

## Дополнения фазы

<!-- Если есть architecture.md / frontend.md — совпадает ли реализация -->

- [ ] `architecture.md` — …
- [ ] `frontend.md` — compliance: сценарии покрыты

секции N/A не писать — нет `frontend.md` / нет unit в §6 → не копировать UX / WIG / Automated tests.

## Соответствие spec

- [ ] §1 результат
- [ ] §5 задачи (deliverables — фичи/файлы; не «тест на каждый пункт»)
- [ ] §6 auto-критерии — см. § Verify ниже; manual/hybrid → `tests.md`

## Cleanup (embedded)

- [ ] Orphan files/CSS — нет ссылок
- [ ] Imports — `export *` / stub вне seam; public entry только узкий named API (если есть pack `typescript-node` / project seams)
- [ ] Код вне §5 — удалён или обоснован (след. approved spec)
- [ ] Файлы в каноничных путях проекта

## Delegation (embedded, optional)

<!-- Trace execute Step 3: main vs Task per block + narrow verify -->

- …

## Auto-fix

<!-- embedded execute-phase only; standalone — по запросу user -->

- …

## Verify

<!-- Auto §6 / AGENTS.md — агент прогнал. Не дублировать в tests.md. -->

- `command` — PASS | FAIL
- …

## Вердикт

Утверждено | Нужны правки
