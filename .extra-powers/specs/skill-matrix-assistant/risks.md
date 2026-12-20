# Риски и технический долг (cross-phase)

Реестр отложенных рисков и долга по инициативе. Канон: [risks-lifecycle.md](../../../.cursor/skills/expd-plan/references/risks-lifecycle.md).

---

## R1. UI может не закодировать `#` в `taskId` при запросе к API

**Статус:** mitigated  
**Тип:** риск  
**Затронутые фазы:** `07-web-ui`  
**Код:** `src/server/routes/tasks.ts`, `src/server/routes/matching.ts`, `src/server/routes/evidence.ts` (после реализации фазы 06)

### Суть / Текущее поведение / Когда критично

Рабочие задачи имеют идентификаторы вида `AB#1001`. В HTTP-пути `/api/tasks/:taskId/...` символ `#` должен передаваться как `%23`; иначе клиент обрежет URL до фрагмента, и запрос уйдёт на неверный путь. Фаза 06 фиксирует контракт и тест с `AB%231001`, но UI появится только в фазе 07 и может не закодировать идентификатор.

### Mitigations — таблица # | мера | фаза-кандидат | статус

| # | мера | фаза-кандидат | статус |
|---|------|---------------|--------|
| 1 | В UI-клиенте кодировать `taskId` через `encodeURIComponent` и покрыть тестом `AB#1001` | `07-web-ui` | mitigated |

### Acceptance (закрытие R1) — чеклист

- [x] В `07-web-ui` все запросы с `taskId` в пути используют `encodeURIComponent` — `web/src/api/urls.ts`, тесты `web/src/__tests__/urls.test.ts`.
- [x] Тест/проверка UI открывает задачу `AB#1001` и получает матчи/план/пакет без 404 — `web/src/__tests__/routing.test.ts`, браузерная проверка deep link `#/tasks/AB%231001` 2026-12-19.
- [x] Контракт API фазы 06 (тест `AB%231001`) остаётся зелёным — `tests/server-api.test.ts` PASS.

## Связанные документы

- [roadmap.md](roadmap.md)
- [context.md](context.md)
- [observations.md](observations.md) — находки по ходу работы (не R*)
- Фазы: `phases/<slug>/spec.md`
