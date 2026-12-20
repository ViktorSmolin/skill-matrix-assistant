# 02-04. Как формировать rules проекта

**Цель:** понять стратегию создания rules — с нуля, из документов, постепенно.

**Предыдущий:** [02-03 · Rules vs Skills](02-03-rules-vs-skills.md) · **Следующий:** [02-05 · Documentation principles](02-05-documentation-principles.md)

---

## Короткий ответ

**Не генерируйте fat rules одним промптом.** Лучший подход — **гибрид**:

1. **Day 0** — минимальный bootstrap из документов + harness template (15–30 мин)
2. **Ongoing** — добавлять rule только когда агент **повторяет** ошибку 2–3 раза
3. **Skill** — для первичного bootstrap и audit, не для «все правила навсегда»

```mermaid
flowchart LR
    docs[Existing docs / codebase] --> bootstrap[Minimal bootstrap Day 0]
    bootstrap --> work[Normal agent work]
    work --> mistake{Same mistake 2-3x?}
    mistake -->|Да| addrule[Add focused rule]
    mistake -->|Нет| work
    addrule --> work
```

---

## Rules vs AGENTS.md — что куда

| Содержание | AGENTS.md | `.cursor/rules/` |
|------------|-----------|------------------|
| `npm run build/test/lint` | ✅ | ❌ (ссылка на AGENTS.md) |
| Always / Ask / Never | ✅ | security.mdc дублирует критичное |
| Stack, folder structure | ✅ кратко | project-context.mdc |
| No-go zones | ✅ | project-context.mdc |
| Style для `*.tsx` | указатель на canonical file | code-style.mdc + globs |
| Release workflow | ❌ | Skill, не rule |
| «Не используй lodash» после 3 ошибок | ❌ | ✅ новый focused rule |

**AGENTS.md** — portable baseline. **Rules** — Cursor-specific, короткие, targeted.

---

## Day 0: новый проект или первый заход

### Минимальный набор (скопировать и заполнить)

| File | alwaysApply | Откуда взять content |
|------|-------------|---------------------|
| `security.mdc` | true | harness defaults as-is |
| `critical-rules.mdc` | true | harness defaults as-is |
| `communication.mdc` | true | harness defaults as-is |
| `project-context.mdc` | true | README, package.json, folder tree |
| `code-style.mdc` | globs | 1–2 canonical files в repo |
| `code-docs.mdc` | globs `**/*.{ts,tsx,js,jsx}` | harness defaults; любой код, legacy `@param` не трогать |
| `readme.mdc` | globs `**/README.md` | harness defaults; extend locally |
| `markdown-docs.mdc` | globs docs/harness | harness defaults; extend locally |

**Не нужно** на Day 0: 10 rules, копия ESLint config, entire architecture doc.

### Если есть документы (README, ADR, wiki, Confluence export)

**Порядок источников:**

1. README / CONTRIBUTING — stack, setup, structure
2. ADR / architecture docs — decisions, no-go zones
3. Existing `.cursorrules` / team conventions — migrate, не копировать blindly
4. Codebase — **canonical examples**, не abstract rules

**Prompt для bootstrap** (через `/expd-author` или внутри `/expo-init`):

```text
Read README, AGENTS.md (if exists), package.json, and top-level folder structure.
Propose MINIMAL .cursor/rules/ split into:
- project-context.mdc (alwaysApply, < 40 lines)
- security.mdc (alwaysApply, harness defaults)
- code-style.mdc (globs for main language)

Rules must REFERENCE canonical files, not copy code.
Do not write rules for things ESLint/Prettier already enforce.
Output proposed files only — wait for approval before creating.
```

Или machine skill `expo-init` из `$EP_HOME/skills/expo-init/SKILL.md`.

**Практика create/edit/review:** machine skill `expd-author` (`$EP_HOME/skills/expd-author/SKILL.md`) — `/expd-author` (CREATE / EDIT / REVIEW modes). Decision tree и rubric — в `references/` skill, не дублируйте здесь.

---

## Skill `/expo-init` — как работает

**Invoke:** `/expo-init` (только вручную, `disable-model-invocation: true`)

Режим — по смыслу сообщения и состоянию workspace (CLI-флаги не нужны):

| Режим | Как вызвать | Что делает |
|-------|-------------|------------|
| **init** | `/expo-init` (+ опционально `@` docs) | С нуля: rules + Qdrant stack + AGENTS.md если нет |
| **update** | `/expo-init` + комментарии / `@` constraints | Читает **существующие** rules, merge по правкам |
| **audit** | `/expo-init` + «audit» | Review bloat/duplicates, предложить delete/merge |
| **meta-to-project** | `/expo-init` после fork / template AGENTS | Заменить meta-секции в AGENTS.md и README |

### Init с нуля

```text
/expo-init @README.md @docs/architecture.md @src/lib/api-client.ts
```

1. Читает `@`-файлы и repo
2. Предлагает preview `project-context.mdc`, `security.mdc`, `code-style.mdc`
3. **Ждёт ваш approve** — без approve файлы не пишет
4. Verify: «как добавить endpoint?» — ответ должен ссылаться на ваши paths

### Update при наличии rules + ваши комментарии

```text
/expo-init

- Never use axios — only src/lib/api-client.ts
- Do not touch packages/legacy/
- Auth: see @docs/architecture/auth.md
```

1. Читает **все** текущие `.cursor/rules/*.mdc`
2. Показывает **diff summary** по файлам (ADD/CHANGE/NEW file)
3. **Merge**, не перезаписывает всё слепо
4. Approve → применяет → verify

### Audit

```text
/expo-init

Сделай audit правил: bloat, duplicates, merge candidates
```

Список rules + line count → предложения delete/merge/globs → approve → опционально следом update с комментариями.

### Важно

- Rules **ссылаются** на файлы (`See src/...`), не копируют codebase
- Длинные docs → `@` или Qdrant, не в `.mdc`
- Один комментарий = одна concern (новый файл если новая тема)

---

## Day 0: автогенерация — да или нет?

| Подход | Verdict |
|--------|---------|
| «Сгенерируй все rules из codebase» одним промптом | ❌ Раздувает контекст, устаревает, дублирует linter |
| Agent **предлагает draft** → вы редактируете → commit | ✅ Для bootstrap |
| Полностью ручное написание | ✅ OK для small projects |
| Incremental only, без bootstrap | ⚠️ Долго до первых results; много повторных ошибок |

**Auto-generation полезна как draft**, не как final source of truth. Вы **обязательно** редактируете: agent не знает ваших негласных no-go zones.

---

## Ongoing: постепенное формирование (основной режим)

Это **рекомендуемая** долгосрочная практика из [Cursor best practices](https://cursor.com/blog/agent-best-practices):

> Add rules only when you notice the agent making the **same mistake repeatedly**.

### Алгоритм

1. Агент ошибся (wrong pattern, wrong lib, touched legacy)
2. Вы исправили вручную или промптом
3. **Та же ошибка снова?** → пора rule
4. Одна concern → один `.mdc` файл, < 50 строк
5. Commit в том же PR что fix

### Пример эволюции

```text
Week 1: agent adds raw fetch instead of api client → fix in chat
Week 1: same again → add rule:

---
description: API calls must use src/lib/api-client.ts
globs: **/*.{ts,tsx}
---
Always use createApiClient() from src/lib/api-client.ts.
Never use raw fetch for internal API routes.
See src/features/users/api.ts as example.
```

### Когда НЕ добавлять rule

- Одноразовая ошибка
- Linter может поймать (use ESLint rule instead)
- Edge case раз в квартал → skill или prompt, не alwaysApply
- Дублирует AGENTS.md

---

## Skill для bootstrap — когда имеет смысл

| | Rule | Skill expo-init |
|--|------|----------------|
| Загрузка | Static in context | On demand |
| Когда | Always/globs | Новый **или существующий** repo без rules, audit, quarterly review |
| Content | Short constraints | Multi-step workflow |

**Создайте skill** если:
- Часто onboarding новых проектов
- Нужен repeatable audit «предложи rules из docs»
- Команда > 1 человека — единый процесс

**Не нужен skill** если один pet project — достаточно prompt выше + harness defaults.

Skill: `expo-init` (`$EP_HOME/skills/expo-init/SKILL.md`) — invoke `/expo-init`

---

## Структура хорошего rule

```markdown
---
description: [specific, trigger terms for intelligent mode]
globs: **/*.ts          # или alwaysApply: true
alwaysApply: false
---

# [One concern title]

## Do
- [2-5 actionable bullets]

## Don't
- [1-3 anti-patterns seen in this project]

## Canonical example
See `path/to/representative/file.ts`
```

**Плохой rule:** 200 строк abstract principles  
**Хороший rule:** 20 строк + pointer to real code

---

## Bootstrap из существующих документов — чеклист

```text
Sources to scan:
- [ ] README.md
- [ ] CONTRIBUTING.md
- [ ] docs/architecture/ or ADR/
- [ ] AGENTS.md (create first if missing)
- [ ] package.json / pyproject.toml (stack)
- [ ] CI config (.github/workflows) — test/lint commands
- [ ] 2-3 best representative source files

Output:
- [ ] project-context.mdc (< 40 lines, overlay alwaysApply — stack via AGENTS/init, не шаблон)
- [ ] security.mdc (overlay alwaysApply)
- [ ] Machine harness MUST lean (`communication.mdc`, `critical-rules.mdc`) — lifecycle/execute не копировать
- [ ] 1-2 scoped rules by language/framework
- [ ] `always-on-layer-budgets.test.mjs` PASS per layer

Verify:
- [ ] Ask agent: "How should I add a new API endpoint?"
- [ ] Agent cites your patterns, not generic blog advice
```

---

## Quarterly audit (optional)

Раз в 1–3 месяца или `/expo-init`:

- Rules still accurate?
- Duplicates between rules / AGENTS.md?
- alwaysApply bloated? → move to globs or skills
- Unused rules? → delete

---

## Anti-patterns

| ❌ | ✅ |
|----|-----|
| 15 alwaysApply rules day one | 2 alwaysApply + scoped |
| Copy Confluence wiki into rules | Pointers + Qdrant RAG for long docs |
| Rule for every linter warning | ESLint in CI |
| Never update rules | Update in same PR as convention change |
| Rules in User Settings only | Project rules in git |

---

## Existing project: AGENTS.md first, потом skill

Строка «AGENTS.md first → security + project-context → incremental» — это **порядок и темп**, не запрет на `/expo-init`.

| Ситуация | Что вызывать |
|----------|--------------|
| Старый repo, **нет** `.cursor/rules/` (или только placeholders) | Сначала `AGENTS.md` → `/expo-init @AGENTS.md @README.md` |
| Есть legacy `.cursorrules` или крупные rules | Phase 2 audit → `/expo-init` (audit, затем update текстом) |
| Rules уже есть, нужны правки | `/expo-init` + комментарии / `@` docs |
| После bootstrap, агент повторяет ошибку | Incremental: один focused rule вручную или через `/expo-init` + комментарии |

**Почему AGENTS.md раньше skill:** skill читает `AGENTS.md` как приоритетный источник (см. SKILL.md). Без него init вытащит stack из README, но пропустит Always/Ask/Never и команды verify. Portable baseline лучше задать явно, потом bootstrap — draft rules, не наоборот.

**Почему не полный first-run на repo с живыми rules:** first-run рассчитан на пустой `.cursor/rules/`; при существующих `.mdc` пишите audit / update в сообщении, иначе риск дублирования или конфликта с legacy.

Пошаговый rollout команды: [09-02-bootstrap-existing-project.md](09-02-bootstrap-existing-project.md)

---

## Рекомендуемая стратегия (summary)

| Phase | Action |
|-------|--------|
| **New project** | clone/copy harness + AGENTS.md + `/expo-init` |
| **Existing project** | AGENTS.md first → `/expo-init` (audit/update текстом) → incremental rules по мере ошибок |
| **Long docs** | Qdrant index, not rules ([05-02-mcp-catalog.md](05-02-mcp-catalog.md)) |
| **Repeated mistakes** | Add focused rule |
| **Complex workflows** | Skill, not rule |

---

**Назад:** [02-03 · Rules vs Skills](02-03-rules-vs-skills.md) · **Далее:** [02-05 · Documentation principles](02-05-documentation-principles.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
