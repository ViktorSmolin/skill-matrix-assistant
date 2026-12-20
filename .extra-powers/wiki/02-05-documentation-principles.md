# 02-05. Documentation principles

**Цель:** понять, **куда** писать документацию harness и **что не дублировать**.

**Предыдущий:** [02-04 · Rules Authoring](02-04-rules-authoring.md) · **Следующий:** [03-01 · Skills](03-01-skills.md)

**Канон:** одна мысль — один source of truth. В других местах — короткая ссылка, не копия.

---

## Роли документов

| Артефакт | Роль | Кто читает | Что писать |
|----------|------|------------|------------|
| [05-03-required-stack.md](05-03-required-stack.md) · [meta README](https://github.com/derx2012/extra-powers/blob/main/README.md) | Setup / install / update (в app — wiki; narrative ядра — GitHub, не в pack) | Человек, bootstrap | Как подключить harness, plugins, Qdrant |
| [README.md](../README.md) | User recipes | Пользователь (Agent chat) | Какой `/expo-*` / `/expd-*` вызвать |
| `AGENTS.md` / `CLAUDE.md` (seed в корне; Cursor / Claude) | Repo operational index | Агент каждую сессию | Build/test, structure, always/ask/never |
| `.cursor/rules/*.mdc` / `.claude/rules/*.md` | Guardrails | Агент (always/globs/intelligent) | Короткие MUST/NEVER, без workflow |
| `code-docs.mdc` | In-code JSDoc (public API) | Агент при работе с `*.{ts,tsx,js,jsx}` | Краткий смысл на русском, без `@param`/`@returns` |
| `readme.mdc` | Module boundary README | Агент при `**/README.md` + триггер из `code-docs.mdc` | Эвристика «когда README», текст на русском |
| Machine skills (`$EP_HOME/skills/**/SKILL.md`) | Procedures | Агент по slash/description | Шаги, gates, verify, agent-only disciplines |
| `.extra-powers/specs/<slug>/` | Initiative context | Агент + review | Context, roadmap, lifecycle |
| `.extra-powers/specs/<slug>/phases/<phase>/spec.md` | Feature contract | Агент + review | Scope, decisions, tasks, verification |
| `.extra-powers/wiki/` | Learning path | Человек, onboarding | Почему и как устроен **harness** |
| `.extra-powers/releases/` | Plugin release notes | Человек после install/update; агент при ведении | Что изменилось в **плагине** Extra Powers от версии к версии; не app changelog |
| `.extra-powers/map/` | Project orientation index | Агент (cold-start), человек | Зоны + таблица модулей со ссылками на boundary README; **не** энциклопедия; `role` — авто-выжимка из README при sync |
| `.extra-powers/scripts/` | Tooling | Агент/skills | CLI, install, audit — не дублировать в wiki |

---

## Decision tree

```mermaid
flowchart TD
    start[Нужна документация] --> q1{Operational для агента в этом repo?}
    q1 -->|Да| q2{Constraint или procedure?}
    q1 -->|Нет| q3{Для пользователя в чате?}
    q2 -->|Constraint| rule[.cursor/rules/*.mdc]
    q2 -->|Procedure| skill[Machine skills $EP_HOME/skills — или project skill через author]
    q3 -->|Да, рецепт| recipes[.extra-powers/README.md]
    q3 -->|Нет| q4{Setup, обучение или заметки версии плагина?}
    q4 -->|Setup| setup[05-03 / meta README]
    q4 -->|Обучение harness| wiki[.extra-powers/wiki/]
    q4 -->|Версии плагина EP| releases[.extra-powers/releases/]
    start --> q5{Контракт одной фичи?}
    q5 -->|Да| spec[.extra-powers/specs/slug/phases/phase/spec.md]
```

---

## Что куда НЕ писать

| Не делай | Вместо этого |
|----------|--------------|
| Release workflow | `/expd-execute` (pipeline); standalone `expa-review`, `expa-write-tests`, `/expo-run-tests` |
| Build commands в каждый rule | AGENTS.md один раз |
| Wiki в spec package | Ссылка + query intent в `analysis.md` |
| COOKBOOK как энциклопедия | Wiki для «почему», COOKBOOK для «что написать» |
| Project map как вторая wiki / always-on rule | `.extra-powers/map/` + boundary README; детали в README |
| App product changelog в `.extra-powers/releases/` | releases — только версии **плагина** Extra Powers |
| Redirect-stub «см. другой файл» | Исправить inbound link на canonical |
| Plugin slash в user docs | Только `/expo-*` / `/expd-*`; сторонние plugin-команды — agent-only |

---

## Spec package vs project docs

| | Spec package | Qdrant / wiki / rules |
|--|--------------|----------------------|
| **Что** | Контракт **этой** фичи | Конвенции **всего** repo |
| **Где** | `.extra-powers/specs/<slug>/phases/<phase>/spec.md` + root context | Qdrant: discovery whitelist + `spec.md`/`purpose.md`/`architecture.md` фаз `готово`; mid-flight `phases/**`, process-корень, `_raw/**` и **`.extra-powers/map/**` по умолчанию не индексируются** |
| **RAG в spec** | Только query intent + top paths в `analysis.md` (plan-time) | Полный output не копировать; активная фаза — `@…/phases/<slug>/`, не search |
| **Lifecycle** | `status.md` + Status в root `roadmap.md` — user `/expd-status` (seals); auto transitions — procedure внутри plan/init/execute skills | N/A |

---

## Update triggers

| Изменение | Обновить |
|-----------|----------|
| Новый user process skill | Machine skill SoT + COOKBOOK / AGENTS; **не** project `.cursor/skills` как SoT |
| Новый always-on rule | Проверить token budget; wiki не дублировать |
| Project RAG corpus | Static audit, then `sync-project --if-stale --json`; nag `/expd-qdrant` only on `needs-recreate`; not after plan/execute; on `updated` agent runs `expa-eval` |
| Feature scope/decisions | `spec.md` first, then code |
| Boundary README | Local `README.md` в той же задаче |
| Новые/исчезнувшие module seams | `/expo-scan` → `project-map` sync; `role` в `modules.md` — авто из README |
| Новый/изменённый public API | JSDoc на русском в той же задаче (`code-docs.mdc`) |
| Новая версия плагина / delta заметок | `sources/ship/releases/v{version}.md` + INDEX; corpus-refresh / pack sidecar |

---

## Static audit

После правок docs/rules/skills запускай:

```bash
node "$EP_HOME/scripts/audit/run.mjs" --root <project>
node "$EP_HOME/scripts/audit/run.mjs" --root <project> --json
```

Проверяет current skill dirs, plugin slash misuse, Qdrant/wiki drift, **битые relative links**
(офлайн), dangling local refs (untracked targets), ingest
policy и др. Канон нового правила: пара фикстур ловит/не ловит + unit. Полный
список: `$EP_HOME/scripts/audit/README.md`.

Handoff hygiene (untracked среди touched, чужая инициатива в index) — **отдельный** CLI на Step 8 execute, не в `run.mjs`.

---

**Назад:** [02-04 · Rules Authoring](02-04-rules-authoring.md) · **Далее:** [03-01 · Skills](03-01-skills.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
