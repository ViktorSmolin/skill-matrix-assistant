# 08. Аудит прогона SDD

**Цель:** после фазы или инициативы разобрать, *как* агент шёл по процессу — и отдать отчёт другому агенту, в ядро или в проект.

**Предыдущий:** [08-04 · UI/UX](08-04-ui-ux-enhancements.md) · **Следующий:** [08-06 · Журнал агентской работы](08-06-agent-work-journal.md)

**Портативность:** артефакты в git, в runtime-памяти проекта; не в индексе Qdrant

<!-- process-audit-canon -->

---

## Зачем

После SDD видно, что получилось (код, ревью, тесты) и сколько заняло (стоимость). Почти не видно, где агент путался, какие инструкции молчали, что тормозит процесс.

Аудит прогона — разбор *хода*, не второе ревью кода. Человек запускает его сам, забирает файл и передаёт другому агенту: починить harness или инструкции проекта. Сам разбор ничего не патчит.

Slash: `/expd-audit --run`. Пакет из чата или `@.extra-powers/specs/<slug>/` по желанию; нет ни того ни другого — спросить. Только явный вызов человека, не из execute и не после каждого `готово` автоматически. Без флага скилл печатает список доступных флагов и останавливается — не угадывает режим. Не путать с `expa-eval` (качество RAG) и `audit/run.mjs` (дрифт корпуса).

**Repo-wide sweep:** `/expd-audit --specs` — отдельный режим, не привязан к одному пакету. Один прогон по всем `.extra-powers/specs/*/` поверх CLI `audit-specs.mjs`: открытые (не «готово») фазы/инициативы с seal-readiness, расхождения `registry.md` ↔ папки, легаси-формат, честность «Осталось». Тот же канон формата ниже, отдельный persist (§ «Где лежит отчёт»). Детали шагов — `expd-audit/SKILL.md` § «Repo-wide режим (`--specs`)».

## Чем это не является

| Уже есть | Про что | Аудит прогона |
|----------|---------|----------------|
| `review.md` | код и diff vs spec | как шли по процессу |
| `observations.md` | грабли для следующих фаз **этой** инициативы | улучшение harness / проекта |
| process-audit routing | разовый лапс → `observations.md`; повторяющийся класс → Handoff extra-powers | не смешивать в одну строку |

<!-- audit-routing-ownership (sot) -->
| `cost-summary.md` | ручная оценка vs календарь | *почему* долго |
| escape-journal | класс пропуска ревью → системный фикс | скорость, путаница, трение |
| `expa-eval` | RAG после индекса | SDD-прогон |
| DIAGNOSE в author-instructions | «агент не знает X» по жалобе | разбор завершённой фазы целиком |

Не класть отчёт в `observations.md`. Не заводить журнал микрорешений во время plan/execute: текущего пакета хватает; дыра «решил в чате, в спеке тишина» — строка аудита.

## Где лежит отчёт

Отчёт не в спеке и не в `_template`.

```text
.extra-powers/project/process-audit/
  index.md
  <spec-slug>/
    YYYY-MM-DD.md
  _specs/
    YYYY-MM-DD.md
```

`_specs/` — единственное исключение из «один canonical `<slug>/YYYY-MM-DD.md` на день»: meta-slug для repo-wide прогонов `/expd-audit --specs` (не имя реального пакета), отдельный от per-slug отчётов выше. `index.md` получает строку с этим же meta-slug, тот же формат «дата + slug + путь».

Каталог `.extra-powers/project/` — protected runtime: install его не копирует и не затирает. Writers по подпапкам: `scan/` — только `expo-scan`; `process-audit/` — только `expd-audit`; `glossary/` — `expd-spec-init` (primary) + `expd-plan` (append verified); `agent-logging/` — `journal-append.mjs` + rule `agent-work-journal` (канон [08-06 · Журнал агентской работы](08-06-agent-work-journal.md); легаси `logs/` — read-only история). Не писать flat и не внутрь чужой подпапки.

Отчёты не в Qdrant: это не SoT продукта. `project/` не в whitelist ingest. Папку отчётов **не** добавлять в `include`. Harness wiki не входит в project collection; machine collection `extra-powers-harness-docs` индексирует wiki/skills/rules плагина, но не living process-audit отчёты.

**Коллизия Persist:** один canonical `<slug>/YYYY-MM-DD.md` на день; если файл уже содержит data-rows в `## Находки`, `/expd-audit` merge-by-id (не silent overwrite) — см. `expd-audit/SKILL.md` § Persist и `scripts/audit/audit-persist-merge.mjs`.

## Формат отчёта

Следующий агент работает по файлу, без исходного чата аудитора.

```markdown
# Process audit: <slug>

- Дата:
- Пакет: `.extra-powers/specs/<slug>/`
- Фазы:
- Репо: meta extra-powers | app
- Evidence: status.md, cost-summary, review.md, questions.md, …

## Находки

| id | Симптом | Evidence | Ownership | Куда |
|----|---------|----------|-----------|------|
| A1 | … | путь + якорь | harness / protected / project | EP skill X / project rule Y |

## Handoff: extra-powers
(готовый блок, если есть harness-строки)

## Handoff: project
(готовый блок, если есть project/protected)

## Не трогать
(ложные следы, разовые сбои, уже закрытое)
```

Правила:

- Нет указателя на артефакт — нет строки
- ownership в таблице важнее длины текста. В app harness-находки — только handoff в extra-powers, не локальный fork `expo-*`/`expd-*`/`expa-*`
- Скорость: толковать уже существующий `cost-summary.md`, не второй секундомер
- Источники: пакет (questions, §4, drift в status, review, test-session, risks, observations), git, транскрипт если доступен
- Пустые секции — норма. «Агент молодец» без ссылок — запрещено
- Скилл пишет файл и путь в чате. Rules/skills/AGENTS не трогает

### Известные паттерны находок

| Паттерн | Evidence | Ownership | Handoff |
|---------|----------|-----------|---------|
| **Pre-canon cost-summary** — sealed фаза, last-four ≠ `computeSealCells` (или приёмка/итого ≫ клип по якорям) | `node "$EP_HOME/scripts/project-state/recalc-cost-summary.mjs" --root "<PROJECT_ROOT>" --slug "<slug>" --detect --json` | project (пакет) | `node "$EP_HOME/scripts/project-state/recalc-cost-summary.mjs" --root "<PROJECT_ROOT>" --slug "<slug>" --dry-run --json` — не auto-apply; **audit MUST NOT `--apply`** |
| **Open** (`--specs`) — фаза/инициатива не «готово»; для «на ревью» — seal-readiness (`ready`/`blocked: <причина>`) | `audit-specs.mjs --json` → `openPhases` (`kind: open-phase`/`open-initiative`) | project (пакет) | Продолжить фазу/инициативу или `/expd-status` seal |
| **Registry parity** (`--specs`) — папка пакета без строки `registry.md` или наоборот | `audit-specs.mjs --json` → `registryParity` | project (пакет) | Поправить `registry.md` вручную |
| **Legacy format** (`--specs`) — статус вне канонического словаря `expd-status`, или у `готово`-пакета нет Cost timing якорей / строки `cost-summary.md` / `**Тип:**` в `risks.md` | `audit-specs.mjs --json` → `legacyFormat` (`kind: legacy-status`/`legacy-schema`); закрытые пакеты — historical факт, не срочный список (разделять от открытых) | project (пакет) | Мигрировать поле на текущую схему, если пакет ещё актуален; закрытый — «не трогать» |
| **Remaining honesty** (`--specs`) — текст «Осталось» в `status.md` не совпадает с фактом, или чек упал на легаси-имени пакета | `audit-specs.mjs --json` → `remainingHonesty` (`kind: remaining-honesty`/`remaining-honesty-error`) | project (пакет) | Поправить «Осталось» в `status.md` фазы |

Чеклист источников и тот же паттерн: skill `expd-audit` → `references/report-checklist.md`.

## Кто чинит

Человек читает отчёт и решает: открыть чат в extra-powers с блоком Handoff EP или в этом репо отдать Handoff project в `expd-author`. В meta-репо harness-находки можно править на месте.

## Дальше

Скилл: `/expd-audit`. Канон формата — эта страница; скилл на неё ссылается, не дублирует таблицы.

---

**Назад:** [08-04 · UI/UX](08-04-ui-ux-enhancements.md) · **Далее:** [08-06 · Журнал агентской работы](08-06-agent-work-journal.md) · [Оглавление](README.md)

*Актуализация: август 2026*
