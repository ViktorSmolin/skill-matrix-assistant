# Спецификация

**Статус:** Approved  
**Пакет:** `.extra-powers/specs/skill-matrix-assistant/`

**Стиль:** канон стиля — 08-02 «Стиль spec (фазы)» — [08-02](../../../../wiki/08-02-feature-packages.md).

**Уровень:** фаза — результат (§1), как делать (§4–5), проверка (§6), оценка трудозатрат (§7). Результат целиком — [../../context.md](../../context.md).

Ссылки: [index.md](index.md) · [purpose.md](purpose.md) · [analysis.md](analysis.md) · [architecture.md](architecture.md) · [status.md](status.md)

---

## 1. Результаты

- [x] `resources.seed.json` содержит материалы для 18 приоритетных компетенций (по 2 материала на компетенцию; title, url, sourceType, concepts, verifiedAt, ttlDays).
- [x] `buildStudyPlan(competenceId, criteriaSeed, resourcesSeed, now)` возвращает `StudyPlan`: 4–5 понятий (пункты чек-листа, в карточках 4–5), только свежие ресурсы (TTL, 2–3 в плане при наличии), практику с действием и ожидаемым артефактом, вопросы самопроверки из `questionsForApprover` (до 3).
- [x] `formatStudyPlanText(plan)` печатает понятный русский план; просроченные материалы не выводятся.
- [x] CLI `study <competenceId> [--json]` работает на реальных seed-файлах; неизвестная компетенция даёт понятную ошибку.

## 2. Область

### Делаем

- Seed `resources.seed.json` и загрузчик с override `APP_RESOURCES_PATH`.
- `src/core/learning/index.ts`: TTL-свежесть, сборка и текстовый формат `StudyPlan`.
- CLI `study` (текст/JSON), тесты, обновление `CLAUDE.md`.

### Не делаем

- Веб-поиск, LLM-конспекты, проверка доступности URL по сети.
- Автоматическое закрытие/отправка компетенций, pet-проекты.
- Изменение `criteria.seed.json` или прогресса профиля.

## 3. Ограничения

- **Стек:** существующий TypeScript strict ESM + Node 22 + Vitest; новых runtime-зависимостей нет.
- **Безопасность:** только чтение локальных seed-файлов; сетевых запросов нет; персональные данные не используются.
- **Совместимость:** контракт `CriteriaCard` фазы 02/03; путь ресурсов `APP_RESOURCES_PATH` или корень проекта.
- **Производительность:** O(число ресурсов), мгновенно.

## 4. Решения

| Решение | Выбор | Почему |
|---------|-------|--------|
| Источник материалов | `resources.seed.json` (root официальной документации) | Без выдуманных ссылок и без сети; расширяемо позже |
| Свежесть | `verifiedAt` + `ttlDays`; `now` параметр | Детерминированно тестируется; просроченные не попадают |
| Понятия | Первые до 5 пунктов `taskChecklist` | Опираются на критерий и не требуют LLM |
| Практика | `evidencePackage` как ожидаемый артефакт | Ведёт к рабочему доказательству |
| Самопроверка | `questionsForApprover` из карточки (до 3; у части карточек 1–2) | Связывает план с вопросами проверяющему без выдуманных вопросов |
| CLI | `study <id> [--json]` | Единый стиль с `progress`/`match` |

## 5. Задачи

- [ ] Создать `resources.seed.json` с материалами для 18 приоритетных компетенций (по кластерам карточек: AI Engineering, Инженерная база, Качество кода, HTML/CSS, React 19+, JavaScript и др.; по 2 материала на компетенцию), поля `competenceId`, `title`, `url`, `sourceType`, `concepts`, `verifiedAt`, `ttlDays`.
- [ ] Создать `src/core/learning/index.ts`: `Resource`, `StudyPlan`, `loadResourcesSeed(path?)`, `isResourceFresh(resource, now)`, `buildStudyPlan(...)`, `formatStudyPlanText(plan)`.
- [ ] Создать `src/cli/study.ts`, подключить `study` в `src/cli/index.ts`: `study <competenceId> [--json]`; ошибка «Компетенция … отсутствует в criteria.seed.json» с exit ≠ 0.
- [ ] Тесты `tests/learning.test.ts` (понятия 1–5, свежие ресурсы, просроченный отсекается, practice/expectedArtifact, selfCheck ≤3, пустой список свежих) и `tests/cli-study.test.ts` (текст и JSON на фикстуре/реальных seed, неизвестная компетенция).
- [ ] Обновить `CLAUDE.md` командой `study <competenceId> [--json]` и env `APP_RESOURCES_PATH`.

## 6. Проверка

```bash
npm run typecheck
npm test
npm run dev -- study 8375 --json
```

### Критерии приёмки

- [ ] [auto] `npm run typecheck` — exit 0.
- [ ] [auto] `resources.seed.json` загружается без ошибок; для каждого из 18 id `criteria.seed.json` есть хотя бы один ресурс с непустыми `title`, `url` (http/https), `sourceType`, `verifiedAt`, `ttlDays > 0`.
- [ ] [auto] `tests/learning.test.ts`: `buildStudyPlan` для 8375 на `2026-12-19` даёт 4–5 понятий, 2–3 свежих ресурса (≥2), непустые `practice.action`/`expectedArtifact`, `selfCheck` — ровно `questionsForApprover` до 3; при `now` после истечения TTL ресурсы отсутствуют (`resources: []`); `formatStudyPlanText` содержит «Понятия», «Материалы», «Практика», «Самопроверка»; неизвестный id → ошибка.
- [ ] [auto] `tests/cli-study.test.ts`: `study 8375 --json` — exit 0, валидный `StudyPlan` с ресурсами; `study 8375` содержит текстовые секции; `study 999999` — exit ≠ 0 и «отсутствует».
- [ ] [auto] `npm test` — все файлы зелёные (не менее 38 тестов суммарно).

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
