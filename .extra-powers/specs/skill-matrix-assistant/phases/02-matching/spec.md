# Спецификация

**Статус:** Approved  
**Пакет:** `.extra-powers/specs/skill-matrix-assistant/`

**Стиль:** канон стиля — 08-02 «Стиль spec (фазы)» — [08-02](../../../../wiki/08-02-feature-packages.md).

**Уровень:** фаза — результат (§1), как делать (§4–5), проверка (§6), оценка трудозатрат (§7). Результат целиком — [../../context.md](../../context.md).

Ссылки: [index.md](index.md) · [purpose.md](purpose.md) · [analysis.md](analysis.md) · [architecture.md](architecture.md) · [status.md](status.md)

---

## 1. Результаты

- [x] `criteria.seed.json` загружается в `core/criteria`; доступны карточки по id и списку.
- [x] `tasks.seed.json` (в `APP_DATA_DIR`) хранит рабочие задачи; импорт JSON идемпотентен по `taskId`, валидирует поля, отклоняет `pet`, маскирует секреты, выставляет `qualityFlags`.
- [x] `matchTask(task, criteria)` возвращает до 5 кандидатов с `verdict`, `confidence`, `matchedCriteria`, `missingEvidence`, `evidenceQuotes`, `recommendedArtifacts`; `ready_for_review` невозможен без полного покрытия чек-листа и артефактов.
- [x] `matchCompetence(competenceId, tasks, cards)` возвращает подходящие рабочие задачи в порядке готовности.
- [x] CLI: `task import --file`, `task list`, `match task <taskId> [--json]`, `match competence <id> [--json]`; pet-задачи не попадают в матчинг.

## 2. Область

### Делаем

- Загрузчик критериев, хранилище задач, ingestion с redaction и quality flags.
- Детерминированный матчер с retrieval по сигналам, покрытием чек-листа/артефактов/метрики, валидатором и обратным поиском.
- CLI-команды `task` и `match`, обновление `CLAUDE.md`.
- Unit и CLI-тесты на фикстурах.

### Не делаем

- LLM-адаптер и смысловую оценку (фаза 04).
- Живые коннекторы Azure Boards/TFS и Git/CI.
- EvidencePlan/EvidencePack и план изучения (фазы 03, 05).
- Изменение официального прогресса профиля.

## 3. Ограничения

- **Стек:** существующий TypeScript strict ESM + Node 22 + Vitest; новых runtime-зависимостей нет.
- **Безопасность:** redaction токенов/паролей/`Authorization`/ключей до сохранения; pet-проекты отбрасываются; сетевых вызовов нет.
- **Совместимость:** JSON-контракт `MatchSuggestion` из `architecture.md` §4; пути от корня проекта с override `APP_DATA_DIR`/`APP_CRITERIA_PATH`/`APP_MATRIX_PATH`.
- **Производительность:** 101×задачи — линейно, на MVP незаметно; top-5 кандидатов.

## 4. Решения

| Решение | Выбор | Почему |
|---------|-------|--------|
| Хранение задач | `tasks.seed.json` в `APP_DATA_DIR`, upsert по `taskId` с `revision` | Просто, идемпотентно, тесты через временную папку |
| Фильтр проектов | `work` матчится; `pet` отклоняется поштучно при импорте и игнорируется матчером; `unknown` отклоняется до явного `projectType: "work"` в `TaskInput` | Правило матрицы: pet не засчитывается |
| Частичный импорт | Невалидные/pet/unknown задачи не сохраняются и попадают в счётчик `rejected`; валидные сохраняются; CLI возвращает exit 0, если файл прочитан (ошибки JSON/файла — exit≠0) | Импорт пачки не падает из-за одной pet-задачи |
| Redaction | Маскировать значения после `Authorization`, `token`, `password`, `apiKey`, `secret`, `Bearer`, `.env`-строки; `secretsDetected` | Секреты не должны попасть в задачу/LLM |
| Retrieval | Попадания `candidateTaskSignals` в `rawText` (case-insensitive), top-5 | Детерминированно и объяснимо; без LLM |
| Проверка критерия | Чек-лист ≥40% слов, ожидаемые типы артефактов по словарю, метрика (цифра/% в тексте) | Даёт объяснимые matched/missing без ложных ready |
| Вердикт | `ready_for_review` только при confidence ≥75 и пустом `missingEvidence`; `needs_evidence` при ≥40; иначе `not_match` | Не выдавать готовый пакет без доказательств |
| Обратный поиск | Тот же расчёт по `work`-задачам, сортировка ready → needs, confidence desc, taskId | Симметричный сценарий «компетенция → задачи» |
| CLI | Текст на русском + `--json`; pet/unknown отклоняются с сообщением | Единый стиль с `progress`, тестируемо |

## 5. Задачи

- [ ] `src/core/criteria/index.ts`: загрузка `criteria.seed.json` (`APP_CRITERIA_PATH` или корень проекта), валидация структуры, `getCriteriaCard(id)`, `listCriteriaCards()`, `CRITERIA_VERSION`; тест в `tests/matching.test.ts`.
- [ ] `src/core/tasks/store.ts`, `src/core/tasks/ingest.ts`, `src/core/tasks/index.ts`: `loadTasks`, `saveTasks`, `importTasks` (валидация, redaction, pet reject, `qualityFlags`, `rawText`, upsert/revision); типы `TaskCard`, `Artifact`, `TaskInput`; тесты `tests/tasks.test.ts`.
- [ ] `src/core/matching/engine.ts`, `src/core/matching/index.ts`: `matchTask(task, cards)`, `matchCompetence(id, tasks, cards)`, retrieval top-5, checklistCoverage, artifactCoverage, metricScore, confidence, verdict, quotes, missingEvidence, `recommendedArtifacts`; валидатор `competenceId`/цитат; тесты `tests/matching.test.ts`.
- [ ] CLI: `src/cli/tasks.ts` и `src/cli/match.ts`, подключить в `src/cli/index.ts`: `task import --file <path>`, `task list`, `match task <taskId> [--json]`, `match competence <id> [--json]`; понятные русские сообщения об ошибках.
- [ ] Фикстуры `tests/fixtures/tasks.seed.json` (рабочая задача AB#1001 с PR/CI/тестами, pet-задача PET#1, задача без артефактов) и CLI-смоук `tests/cli-matching.test.ts` с временным `APP_DATA_DIR`.
- [ ] Обновить `CLAUDE.md` командами `task import/list`, `match task/competence`.

## 6. Проверка

```bash
npm run typecheck
npm test
npm run dev -- task list
npm run dev -- match task AB#1001 --json
npm run dev -- match competence 8375 --json
```

### Критерии приёмки

- [ ] [auto] `npm run typecheck` — exit 0.
- [ ] [auto] `npm test` — все тесты зелёные; `tests/matching.test.ts` проверяет: pet task → пустой результат; AB#1001 с текстом под 8375 и артефактами без spec/log даёт детерминированный `needs_evidence` с непустым `missingEvidence`; задача AB#1002 без артефактов не получает `ready_for_review`; синтетическая задача с полным покрытием чек-листа/артефактов/метрики получает `ready_for_review`; `competenceId` только из `criteria.seed.json`; `evidenceQuotes` — подстроки исходных текстов.
- [ ] [auto] `tests/matching.test.ts` проверяет обратный поиск: `matchCompetence(8375, tasks, criteria)` возвращает только `work`-задачи и сортирует `ready_for_review` раньше `needs_evidence`.
- [ ] [auto] `tests/tasks.test.ts` проверяет: импорт отклоняет `pet` и `unknown` без явного `work`; повторный импорт того же `taskId` увеличивает `revision` и не создаёт дубль; секреты (`Authorization: Bearer ...`, `password=...`) маскируются, `secretsDetected=true`.
- [ ] [auto] CLI-смоук `tests/cli-matching.test.ts` (временный `APP_DATA_DIR`, `APP_CRITERIA_PATH=criteria.seed.json`): `task import --file tests/fixtures/tasks.seed.json` → exit 0 и в выводе есть импортировано; `task list` показывает AB#1001 и не показывает PET#1; `match task AB#1001 --json` — валидный массив `MatchSuggestion` с хотя бы одним кандидатом; `match competence 8375 --json` — массив с taskId AB#1001 и отсутствием PET#1.
- [ ] [auto] `npm run dev -- match task AB#1001 --json` на реальном `tasks.seed.json` (если файл есть) возвращает валидный JSON; на пустом `APP_DATA_DIR` команда даёт понятную ошибку и exit ≠ 0, не падая stacktrace.

## 7. Оценка трудозатрат

- **Ручная разработка (оценка), часы:** 14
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
