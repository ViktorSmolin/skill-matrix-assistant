# Отчёт ревью

**Spec:** [spec.md](spec.md)  
**Дата:** 2026-12-19

## Archetypes

Archetypes: N/A — diff не переносит prose в `references/`, не расширяет policy/allowlist, не добавляет CLI-флаги/новые правила workflow (UI-скрипты — обычная сборка приложения).

## Adversarial

Adversarial: ran; agent `ses_d7336a424ffe6b1LfJq7UsWXXQ`

- Closed: выбор файла импорта терял `currentTarget` после `await` и не сбрасывал input — сохранён `input` до `await`, сброс выполняется сразу.
- Closed: при смене маршрута успевали отрендериться старые данные, а импорт не отменялся при уходе — экраны задачи/пакета получили `key` по параметрам, `importTasks` принимает `AbortSignal`, `TasksPage` отменяет запрос при unmount.
- Closed: таймаут при чтении тела и ошибка `CONFIG_ERROR` маскировались под `AbortError`/`NETWORK` — маппинг ошибок вынесен, `resolveApiBaseUrl` вызывается вне сетевого catch, таймаут покрывает чтение тела; добавлены `client.test.ts`.
- Closed: у новых публичных экспортов, хуков и компонентов не было JSDoc — добавлены короткие русские комментарии.
- Closed: глобальный `testTimeout` не был обоснован, не было тестов ошибок клиента/`fileSafeTaskId`, тест даты зависел от таймзоны — обоснование добавлено в `architecture.md`, добавлены тесты, `formatDate` считает дату в UTC.
- Closed: на пустом экране задач было две primary-кнопки, имя файла и текст ошибки скачивания расходились с microcopy, спиннер не уважал reduced-motion, `overflow-x: hidden` маскировал возможный горизонтальный overflow — исправлены одна primary, имя `pack-AB#1001-8375.md`, общий текст ошибки, `prefers-reduced-motion`, `overflow-x` убран; добавлены skip-link, `theme-color`, атрибуты полей и `touch-action`.
- Closed: WIG-аудит выявил мелкие замечания по доступности/типографике (loading-многоточия, skip-link, `aria-live`, подписи полей) — исправлены в auto-fix.

## Что проверяли

- diff vs `spec.md` §5–6, `architecture.md`, `frontend.md`, `preview/screen-task.html`
- R1: все пути и hash-маршруты с `taskId`, deep link `AB#1001`
- API-клиент: `encodeURIComponent`, таймаут/abort, разбор ошибок, same-origin `VITE_API_BASE_URL`, `AbortController`
- импорт JSON: невалидный JSON, файл >1 МиБ, pet-отклонения, двойной submit, отмена при unmount, маскировка секретов сервером
- экраны: прогресс, задачи, задача и матчи, пакет доказательств, 404; loading/empty/error/retry
- безопасность ссылок `safeHttpUrl`, внешние ссылки `rel="noopener noreferrer"`, отсутствие `dangerouslySetInnerHTML`/логирования payload
- доступность и WIG: focus-visible, semantic links/buttons, labels, aria-live, reduced-motion, 375px
- сборка/типы: root + `tsconfig.web.json`, `vite build`, серверный `build` не сломан, React/Vite в `devDependencies`

## Находки

### Критичные

- Нет.

### Важные

- Нет открытых: все 4 находки независимого прохода и сопутствующие замечания закрыты в auto-fix (см. § Adversarial и § Auto-fix).

### Мелкие

- Нет открытых. На будущее: `npm audit` показывает dev-only уязвимости Vitest 3.2.7 (transitive `tinypool`/`@vitest/mocker`); обновление до Vitest 5 — отдельная задача вне scope, runtime-аудит (`--omit=dev`) чист.

## UX quality

- Design source `generic`: DS/кита/макета нет; выбранные паттерны помечены предположением в `frontend.md`.
- `frontend.md` § Layout sketch / Компоновка и `preview/screen-task.html` соответствуют реализации: primary «Открыть пакет доказательств» на лучшем матче, состояния загрузки/пустоты/ошибки с «Повторить» и возвратом, microcopy совпадает.
- Все 5 UX-решений из `frontend.md` отражены в коде; новых незалогированных отклонений нет.

### WIG audit

Первичный проход (fetch guidelines выполнен) выявил и закрыл в auto-fix:
- `web/index.html` — не было `theme-color`, favicon-data → добавлены.
- `web/src/components/Layout.tsx` — не было skip-link к main → добавлен.
- `web/src/pages/TasksPage.tsx` — не было `name`/`autocomplete`/`spellcheck` у JSON-поля, две primary на пустом экране → исправлено.
- `web/src/styles.css` — `overflow-x: hidden` маскировал overflow, спиннер без reduced-motion, не было `touch-action` → исправлено.
- `web/src/pages/TasksPage.tsx`, `ProgressPage.tsx`, `TaskDetailPage.tsx`, `EvidencePackPage.tsx` — loading-подписи с `...` → переведены на `…`.

Re-audit после правок: pass (явных нарушений правил не осталось).

## Deferred / cross-phase

- R1 (из плана, triage Mitigate) — UI мог не закодировать `#` в `taskId` → `../../risks.md R1`; статус `mitigated`, ожидает автоматического `closed` при seal фазы. Новых deferred-находок нет.

## Дополнения фазы

- [x] `architecture.md` — совпадает с реализацией; дерево дополнено `web/src/vite-env.d.ts`, `web/src/__tests__/client.test.ts`, `vitest.config.ts`.
- [x] `frontend.md` — Tier 1 закрыт, preview создан и проверен в браузере; реализация соответствует § Layout sketch и § UX decisions.
- [ ] `questions.md` — не нужен.

## Соответствие spec

- [x] §1 результат — SPA, экраны, импорт, матчи, пакет, кодирование `taskId`, тесты и документация реализованы; браузерные сценарии переданы в `tests.md`.
- [x] §5 задачи — все deliverables выполнены; дополнительно добавлены `client.test.ts`, обоснование `testTimeout`, правки WIG.
- [x] §6 auto-критерии — PASS (см. § Verify); manual-критерии ожидают `/expo-run-tests` и отмечены в `tests.md` как pending.

## Cleanup (embedded)

- [x] Orphan files — новых файлов без ссылок нет.
- [x] Imports — `web/src/api/index.ts` — узкий named seam; `export *` и stub-файлов в новом коде нет.
- [x] Код вне §5 — `vitest.config.ts` (testTimeout 45s из-за тяжёлых параллельных тестов) и WIG-правки; контракты API/сервера не менялись.
- [x] Файлы в каноничных путях; `web/src/styles.css` — единственный CSS-файл, размер объясним назначением.

## Delegation (embedded)

- Реализация: main agent (UI-блоки связаны общими типами/стилями).
- Adversarial pass: Task `generalPurpose` readonly, `ses_d7336a424ffe6b1LfJq7UsWXXQ`.

## Auto-fix

1. `TasksPage.tsx`: сохранён `input` до `await`, сброс сразу; `importTasks` с `AbortSignal`, отмена при unmount; одна primary на пустом экране; атрибуты полей.
2. `App.tsx`: `key` по `taskId`/`competenceId` — нет показа старых данных при смене маршрута.
3. `api/client.ts`: `resolveApiBaseUrl` вне сетевого catch, таймаут/abort покрывает чтение тела; `importTasks` принимает signal; JSDoc. `client.test.ts` — 3 теста; `format.test.ts` — `fileSafeTaskId`, UTC-дата.
4. `utils/format.ts`: `formatDate` в UTC, `fileSafeTaskId` сохраняет `#`; `EvidencePackPage` — имя `pack-AB#1001-8375.md` и общий текст ошибки скачивания.
5. JSDoc добавлен в `api/*`, `routing.ts`, `hooks/*`, `components/*`, `pages/*`, `utils/format.ts`.
6. `styles.css` / `index.html` / `Layout.tsx`: skip-link, `theme-color`, `touch-action`, `prefers-reduced-motion`, убран `overflow-x: hidden`.
7. `architecture.md`: обоснован `testTimeout`, обновлено дерево файлов.

Все находки закрыты за один цикл auto-fix; открытых Warning/Critical нет.

## Verify

- `npm run typecheck` — PASS (root + `tsconfig.web.json`).
- `npm test -- web/src/__tests__/urls.test.ts web/src/__tests__/routing.test.ts web/src/__tests__/format.test.ts web/src/__tests__/client.test.ts` — PASS (4 файла, 9 тестов).
- `npm test` — PASS (19 файлов, 73 теста).
- `npm run build` — PASS (серверная сборка не сломана).
- `npm run build:web` — PASS; `dist/web/index.html` содержит `id="root"` и собранный JS/CSS, без `src/main.tsx`.
- Браузерная проверка агентом до auto-fix (Vite preview + API с фикстурами): прогресс, список задач, deep link `#/tasks/AB%231001`, матчи, пакет, скачивание `pack-*.md`, копирование «Скопировано», импорт невалидного/валидного JSON, консоль без ошибок; после auto-fix на финальной сборке повторно проверен 375px на пакете (`scrollWidth 360 <= 375`). Полный ручной прогон — в `tests.md`.
- `npm audit --omit=dev` — 0 уязвимостей; dev-only audit (Vitest 3.2.7) зафиксирован как Suggestion на будущее.

## Вердикт

Утверждено
