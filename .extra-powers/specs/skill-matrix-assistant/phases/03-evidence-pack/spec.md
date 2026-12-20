# Спецификация

**Статус:** Approved  
**Пакет:** `.extra-powers/specs/skill-matrix-assistant/`

**Стиль:** канон стиля — 08-02 «Стиль spec (фазы)» — [08-02](../../../../wiki/08-02-feature-packages.md).

**Уровень:** фаза — результат (§1), как делать (§4–5), проверка (§6), оценка трудозатрат (§7). Результат целиком — [../../context.md](../../context.md).

Ссылки: [index.md](index.md) · [purpose.md](purpose.md) · [analysis.md](analysis.md) · [architecture.md](architecture.md) · [status.md](status.md)

---

## 1. Результаты

- [x] `buildEvidencePlan(suggestion, card)` возвращает пункты чек-листа со статусами `done`/`missing`, действия по пробелам (непокрытые пункты и отсутствующие артефакты) и ожидаемые артефакты.
- [x] `buildEvidencePack(...)` собирает пакет в формате официальной карточки: `files[]`, `links[]` (URL + название), `defenseComment`, `criteriaChecklist[]`, `source`, `questionsForApprover[]`, `history[]`, версии.
- [x] `formatEvidencePackMarkdown(pack)` выдаёт Markdown с разделами «Требования матрицы», «Чек-лист», «Файлы», «Ссылки», «Комментарий к защите», «Вопросы проверяющему», «История».
- [x] CLI `plan <competenceId> <taskId> [--json]` и `pack <competenceId> <taskId> [--out <path>] [--json]` работают на реальных seed-файлах и фикстурах.

## 2. Область

### Делаем

- Модуль `src/core/evidence` с планом, пакетом и Markdown-форматированием.
- Расширение типа `CriteriaCard`: опциональное `source` на карточке; `questionsForApprover`, `notCounted` в `criteria` (как в `criteria.seed.json`).
- CLI `plan`/`pack`, команда `--out` для сохранения Markdown-файла.
- Тесты unit и CLI-смоук; обновление `CLAUDE.md`.

### Не делаем

- Загрузка файлов в skill-matrix, автоотправка проверяющему, лимиты 10×25 МБ (проверка лимитов — при интеграции).
- LLM-генерация комментария и резюме (фаза 04).
- Изменение официального прогресса профиля.

## 3. Ограничения

- **Стек:** существующий TypeScript strict ESM + Node 22 + Vitest; новых runtime-зависимостей нет.
- **Безопасность:** пакет строится только из `work`-задачи и уже очищенных данных; pet не допускается (матч пуст).
- **Совместимость:** контракт `MatchSuggestion` из фазы 02; пути `APP_DATA_DIR`/`APP_CRITERIA_PATH`/`APP_MATRIX_PATH`.
- **Производительность:** линейно по артефактам/пунктам, без сети.

## 4. Решения

| Решение | Выбор | Почему |
|---------|-------|--------|
| Источник пакета | `buildEvidencePack(suggestion, card, task)` | Использует готовый матч фазы 02, не дублирует матчинг |
| Файлы и ссылки | Артефакты с URL → `links` (`title`, `url`); без URL → `files` | Повторяет официальные поля «Ссылки» и «Файлы» |
| Комментарий | Детерминированный черновик 2–4 предложения | Работает без LLM; фаза 04 может улучшить текст |
| Пробелы | Пакет собирается и при `needs_evidence`; в комментарии и чек-листе явно указано, чего не хватает | Пользователь видит план добора, а не пустоту |
| Формат вывода | Markdown по умолчанию, JSON по `--json`; `--out` пишет файл | Удобно читать и переносить в карточку; тестируемо |
| Права/лимиты | Лимиты 10 файлов / 25 МБ не валидируются в MVP, отмечаются в тексте | Реальный импорт файлов вне scope |

## 5. Задачи

- [ ] Расширить `CriteriaCard` в `src/core/criteria/index.ts`: опциональное `source` на карточке и `questionsForApprover`/`notCounted` в `criteria`.
- [ ] Создать `src/core/evidence/index.ts`: типы `EvidenceItem`, `EvidenceAction`, `EvidencePlan`, `EvidencePack`; `buildEvidencePlan(suggestion, card)`, `buildEvidencePack(suggestion, card, task)`, `formatEvidencePackMarkdown(pack)`.
- [ ] Создать `src/cli/evidence.ts`; подключить `plan` и `pack` в `src/cli/index.ts`; `--out` создаёт папки и пишет Markdown; `--json` печатает JSON; понятные ошибки.
- [ ] Тесты `tests/evidence.test.ts` и `tests/cli-evidence.test.ts`: план/пакет по AB#1001 + 8375; links с title/url; файлы без URL; комментарий; вопросы; Markdown-секции; CLI `--json` и `--out` во временную папку.
- [ ] Обновить `CLAUDE.md` командами `plan`, `pack`.

## 6. Проверка

```bash
npm run typecheck
npm test
npm run dev -- plan 8375 AB#1001 --json
npm run dev -- pack 8375 AB#1001 --out packs/8375-AB1001.md
```

### Критерии приёмки

- [ ] [auto] `npm run typecheck` — exit 0.
- [ ] [auto] `tests/evidence.test.ts`: для AB#1001 + 8375 `items` содержит 5 пунктов (все `done` по `matchedCriteria`), а `actions` не пуст из-за отсутствующих артефактов `spec`/`log`; `pack.links` содержит PR/CI/тесты с `title` и `url`; `pack.defenseComment` не пуст; `pack.criteriaChecklist` соответствует числу пунктов чек-листа карточки; `pack.source.description` совпадает с карточкой; `formatEvidencePackMarkdown` содержит заголовки «Требования матрицы», «Чек-лист», «Файлы», «Ссылки», «Комментарий к защите», «Вопросы проверяющему», «История».
- [ ] [auto] `tests/evidence.test.ts`: артефакт без `url` попадает в `files`, а не в `links`; при `ready_for_review`-синтетическом матче `actions` пуст.
- [ ] [auto] `tests/cli-evidence.test.ts`: `plan 8375 AB#1001 --json` — валидный JSON `EvidencePlan`; `pack 8375 AB#1001 --out <tmp>/pack.md` — exit 0, файл создан и содержит Markdown-пакет; `pack` без `--out` печатает Markdown.
- [ ] [auto] `npm test` — все файлы зелёные (не менее 25 тестов суммарно).

## 7. Оценка трудозатрат

- **Ручная разработка (оценка), часы:** 10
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
