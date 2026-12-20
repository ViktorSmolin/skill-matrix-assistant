# Отчёт ревью

**Spec:** [../spec.md](../spec.md)  
**Дата:** 2026-12-20

## Archetypes

Archetypes: N/A — diff не меняет skills/rules/AGENTS/CLI-policy; правки README/CLAUDE — пользовательская документация по новому экрану и API.

## Adversarial

Adversarial: ran agent `ses_d6bdc0e46ffeAOVlysRToZFqch`

- Closed: `GET /api/competences/:id` больше не читает `resources.seed.json`, если у компетенции нет карточки критериев; добавлен HTTP-тест fallback на компетенции 538 с отсутствующим файлом ресурсов.
- Closed: добавлен API-тест с истёкшим `config.now`, подтверждающий, что маршрут передаёт время в `buildStudyPlan` и получает пустой список ресурсов.
- Closed: пустой/пробельный `threshold` нормализуется в ядре, а `TextOrFallback` показывает `—` для пустых строк.
- Closed: карточка «Прогресса» не вызывает `competenceHash` для некорректного id из API и не роняет весь экран.
- Closed: добавлен unit-тест нормализации пробельных полей матрицы.

## Что проверяли

- `git diff` vs `spec.md` §5–6 и `architecture.md` / `frontend.md`
- контракт `GET /api/competences/:id`: 200/400/404, fallback без критериев и без ресурсов, детерминированный `now`
- безопасность внешних ссылок (`safeHttpUrl`, `target="_blank"`, `rel="noopener noreferrer"`)
- состояния loading / empty / error / success и ручной сценарий в браузере
- существующие маршруты `/api/competences/:id/study` и `/api/competences/:id/matches` не сломаны

## Находки

### Критичные

Открытых нет.

### Важные

Открытых нет. Две находки adversarial-прохода (чтение ресурсов на маршруте fallback и нефальсифицируемый `now` в API-тесте) исправлены в Step 6.

### Мелкие

Открытых нет. Три находки adversarial-прохода (пустой `threshold`, вызов `competenceHash` в рендере, тест нормализации полей) закрыты в Step 6.

## Deferred / cross-phase

Нет deferred / cross-phase находок. `R1` остаётся `mitigated` и к фазе не относится.

## Дополнения фазы

- [x] `architecture.md` — контракт и дерево файлов совпадают с реализацией; добавлен `AsyncState.tsx` в список изменённых файлов.
- [x] `frontend.md` — compliance: две колонки, все поля, fallback/error/loading-состояния и microcopy покрыты; primary action — первая безопасная ссылка материала.

### UX quality

- Двухколоночная компоновка соответствует `frontend.md` и preview; на desktop заголовок, левая колонка деталей и правая колонка материалов читаются без перекрытий.
- Длинные описания и ссылки переносятся (`overflowWrap: 'anywhere'`), внешние ссылки открываются в новой вкладке с `noopener noreferrer`, не-http(s) URL не становится ссылкой.
- Fallback для компетенции 538 и 404 для 999999 проверены в браузере; сетевая ошибка показывает «Повторить» и возврат к прогрессу.

### WIG audit

- `web/src/pages/CompetenceDetailPage.tsx` — pass
- `web/src/pages/ProgressPage.tsx` — pass

Замечаний по Web Interface Guidelines нет: ссылки-карточки используют `<a>`, декоративная стрелка скрыта `aria-hidden`, заголовки иерархичны, loading объявляется через `role="status"`, даты форматируются через `Intl`.

## Соответствие spec

- [x] §1 результат — переход из изучаемых компетенций, экран с двумя колонками, fallback и API работают
- [x] §5 задачи — ядро, маршрут, клиент/маршрут UI, ссылки на «Прогрессе», экран, тесты, документация
- [x] §6 auto-критерии — см. § Verify; manual-критерии вынесены в `tests.md`

## Cleanup (embedded)

- [x] Orphan files/CSS — нет
- [x] Imports — новых `export *` / stub вне seam нет; `web/src/api/index.ts` — узкий named seam
- [x] Код вне §5 — только опциональный `title` в `AsyncState.tsx` для microcopy ошибки, зафиксирован в `status.md` § Расхождения с spec
- [x] Файлы в каноничных путях проекта

## Delegation (embedded, optional)

- Основная реализация — main agent; adversarial review — Task `general` readonly (`ses_d6bdc0e46ffeAOVlysRToZFqch`).
- Точечная проверка: targeted tests (25), `npm run typecheck`, `npm run build`, `npm run build:web`, полный `npm test` (93).

## Auto-fix

- `src/server/routes/competenceDetail.ts` — ресурсы читаются только при наличии карточки критериев; fallback для 538 не зависит от `resources.seed.json`.
- `tests/server-api.test.ts` — добавлены проверки fallback без ресурсов и истёкшего `config.now`.
- `src/core/competenceDetail/index.ts`, `web/src/pages/CompetenceDetailPage.tsx` — нормализация пустых полей и `TextOrFallback`.
- `web/src/pages/ProgressPage.tsx` — безопасная отрисовка карточки при некорректном id из API.
- `tests/competence-detail.test.ts` — тест нормализации пробельных полей матрицы.

## Verify

- `npm run typecheck` — PASS
- `npm run build` — PASS
- `npm run build:web` — PASS (предупреждение Vite о размере chunk > 500 kB)
- `npx vitest run tests/competence-detail.test.ts tests/server-api.test.ts web/src/__tests__/routing.test.ts web/src/__tests__/urls.test.ts` — PASS (4 файла, 25 тестов)
- `npm test` — PASS (23 файла, 93 теста)
- Ручная проверка в браузере: `#/progress` → карточка 8375 со стрелкой → `#/competences/8375` (все поля и материалы), `#/competences/538` (fallback), `#/competences/999999` (404), сетевая ошибка и «Повторить», возврат «К прогрессу» — PASS.
- Пост-ревью изменение по запросу пользователя (`!` и popover «Что требуется» в блоке «Описание»): `npm run typecheck` — PASS, `npm run build:web` — PASS, targeted main-тесты — PASS (35); полный `npm test` в текущем окружении дополнительно подхватывает сторонний worktree `.kilo/worktrees/early-coil` и падает на нём из-за отсутствующих зависимостей — к изменению не относится. Проверка UI — в `tests.md` TC-07.
- Этап 1 DeepSeek Harness: `competenceDetail` больше не отдаёт статические материалы, добавлен `POST /api/competences/:id/materials/search` и кнопка «Найти материалы»; `npm run typecheck`, `npm run build`, `npm run build:web` — PASS; `npx vitest run --exclude ".kilo/**" --exclude "node_modules/**" --exclude "dist/**"` — PASS (24 файла, 99 тестов). Живой вызов DSH без `DEEPSEEK_API_KEY` возвращает понятную 503 `HARNESS_UNAVAILABLE`; UI-проверка — в `tests.md` TC-08.

## Вердикт

Утверждено
