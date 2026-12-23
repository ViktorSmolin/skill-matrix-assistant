# Отчёт ревью

**Spec:** [spec.md](spec.md)  
**Дата:** 2026-12-23

## Archetypes

Archetypes: N/A — diff не меняет skills/rules/AGENTS/CLI-policy; добавляется app-скил и код приложения.

## Adversarial

Adversarial: ran agent `ses_d5c18994effedNqDovnB4q8MP8`

- Closed: повторное наведение после ошибки больше не запускает DSH заново — `load()` учитывает `error !== null`, перезапуск только по «Повторить».
- Closed: текст скила приведён в соответствие с парсером: при отсутствии полезных данных модель возвращает короткую фразу, а не пустую строку.
- Closed: добавлен тест инвалидации кэша при изменении текста скила; добавлены API-тесты 502 `INVALID_RESPONSE` и 504 `HARNESS_TIMEOUT`; тест лога материалов проверяет `operation: materials-search`.
- Closed: закрытие по Esc возвращает фокус на знак `!`; добавлен `aria-live="polite"` для асинхронного содержимого подсказки.
- Accepted constraint: одновременная запись кэша из разных процессов не сериализуется; в одном процессе Node чтение-изменение-запись идут синхронно после `await`, поэтому lost update внутри одного сервера не возникает. Многопроцессный режим — вне границ локального однопользовательского контура (см. `architecture.md` §5).

## Что проверяли

- `git diff` vs `spec.md` §5–6, `architecture.md`, `frontend.md`
- контракт `POST /api/competences/:id/description/humanize`: 200/400/404/502/503/504
- кэш: хиты, инвалидация при изменении описания/скила, повреждённый файл, отсутствие записи при ошибке
- UI: hover/focus/click, fallback на исходный текст, «Повторить», сохранение секции «Что требуется», закрытие и возврат фокуса
- существующие маршруты компетенции, материалов, `/study` и `/matches`

## Находки

### Критичные

Открытых нет.

### Важные

Открытых нет. Три находки adversarial-прохода (повторный запрос после ошибки, противоречие скила и парсера, неполные тесты инвалидации/ошибок) исправлены в Step 6.

### Мелкие

Открытых нет. Замечания по возврату фокуса и `aria-live` исправлены; ограничение многопроцессного кэша осознанно принято и описано в `architecture.md` §5.

## Deferred / cross-phase

Нет deferred / cross-phase находок. `R1` остаётся `mitigated` и к фазе не относится.

## Дополнения фазы

- [x] `architecture.md` — контракт API, сервис с DI, кэш, app-скил и общий логгер совпадают с реализацией.
- [x] `frontend.md` — compliance: hover/focus/click, загрузка без выдуманного прогресса, fallback и «Повторить», сохранение секции «Что требуется», кэш-подпись и возврат фокуса покрыты.

### UX quality

- Исходный текст в блоке «Описание» не заменяется; подсказка показывает исходный текст во время загрузки/ошибки и переработанный — после успеха.
- Знак `!` доступен с клавиатуры, `aria-expanded`/`aria-haspopup` обновляются, Esc возвращает фокус; секция «Что требуется» и прежний fallback для компетенций без критериев сохранены.
- Popover ограничен `maxHeight: 70vh` и `maxWidth: 420`, длинные тексты переносятся (`overflowWrap: 'anywhere'`).

### WIG audit

- `web/src/pages/CompetenceDetailPage.tsx` — pass: icon-only кнопка имеет `aria-label`, асинхронное содержимое `aria-live="polite"`, длинный текст обрабатывается, ошибка содержит следующий шаг, ссылок/HTML в подсказке нет.
- `web/src/api/client.ts`, `web/src/api/urls.ts` — не UI, замечаний по WIG нет.

## Соответствие spec

- [x] §1 результат — app-скил, ядро с кэшем, API, подсказка и fallback реализованы
- [x] §5 задачи — скил, логгер, ядро, маршрут, клиент, UI и документация выполнены
- [x] §6 auto-критерии — см. § Verify; manual-критерии вынесены в `tests.md`

## Cleanup (embedded)

- [x] Orphan files/CSS — нет; `RequirementsHint` заменён на `DescriptionHint`
- [x] Imports — новых `export *` / stub вне seam нет; `writeHarnessLog` экспортирован из существующего DSH-модуля
- [x] Код вне §5 — только `skillPath` в опциях сервиса для теста инвалидации скила и `EMPTY_DESCRIPTION` в коде ошибок; зафиксировано в `architecture.md`
- [x] Файлы в каноничных путях проекта

## Delegation (embedded, optional)

- Основная реализация — main agent; adversarial review — Task `general` readonly (`ses_d5c18994effedNqDovnB4q8MP8`).
- Проверка: targeted-тесты (36), `npm run typecheck`, `npm run build`, `npm run build:web`, полный прогон основного проекта (25 файлов, 107 тестов).

## Auto-fix

- `web/src/pages/CompetenceDetailPage.tsx` — повторный запрос после ошибки не запускается автоматически; возврат фокуса по Esc; `aria-live="polite"`.
- `skills/human-description/SKILL.md` — согласован fallback-ответ при отсутствии полезных данных.
- `tests/human-description.test.ts` — добавлена инвалидация кэша при изменении текста скила.
- `tests/server-api.test.ts` — добавлены проверки 502/504 для DSH-ошибок.
- `tests/deepseek-harness.test.ts` — проверка `operation: materials-search` в общем логе.
- `architecture.md` — зафиксированы `skillPath`, общий логгер и граница многопроцессного кэша.

## Verify

- `npm run typecheck` — PASS
- `npm run build` — PASS
- `npm run build:web` — PASS (предупреждение Vite о размере chunk > 500 kB)
- `npx vitest run tests/human-description.test.ts tests/server-api.test.ts tests/competence-detail.test.ts tests/deepseek-harness.test.ts web/src/__tests__/urls.test.ts --exclude ".kilo/**"` — PASS (5 файлов, 36 тестов)
- `npx vitest run --exclude ".kilo/**" --exclude "node_modules/**" --exclude "dist/**"` — PASS (25 файлов, 107 тестов)
- `node scripts/readme-coverage/run.mjs --json --include src --include web` — skipped (25 safe roots, нет owner README в проекте); advisory
- Ручная проверка в браузере не запускалась в execute: dev-серверы остановлены; сценарий вынесен в `tests.md`.

## Вердикт

Утверждено
