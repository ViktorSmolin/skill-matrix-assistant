# 04. Custom agents: роли, слои, best practices

**Цель:** понять, **когда** нужны `.cursor/agents/`, **чем** они отличаются от Task tool и harness skills — и не дублировать то, что уже дают process skills.

**Предыдущий:** [04-01 · Subagents](04-01-subagents-and-orchestration.md) · **Следующий:** [05-01 · MCP](05-01-mcp.md)

**Портативность:** Cursor-only

---

## Короткий ответ: писать wiki или хватит harness skills?

**Имеет смысл документировать — но на другом уровне.**

| Слой | Что это | Кто «владеет» |
|------|---------|---------------|
| **Agent / Ask / Debug** | Режимы основного чата (IDE) | Cursor IDE |
| **Task tool** (`explore`, `shell`, …) | Встроенные subagents с изолированным контекстом | Cursor runtime |
| **`$EP_HOME/skills/`** (и stubs) | Process workflow (spec, feature, verify, review, debug) | Harness / machine plugin |
| **`.cursor/agents/`** | Кастомные роли с project-specific промптом | Ваш проект / overlay; отдельно от него — harness ставит свой `readonly-reviewer` через машинный plugin, не через этот project-overlay (см. ниже) |

Harness skills отвечают на **«как вести процесс разработки»** (user-facing slash). Custom agents — на **«какую экспертизу делегировать в этом репозитории»** (стек, conventions, чеклисты).

**Не дублируйте:** не создавайте generic debugger/reviewer agent — используйте `/expo-debug`, `expa-review`. Добавляйте custom agent для **project context**: AGENTS.md, domain rules, security checklist.

Process integration: [05-03-required-stack.md](05-03-required-stack.md)

---

## Mental model: кто orchestrator?

**Orchestrator — это не отдельный файл.** Main Agent решает, когда переключить режим, вызвать Task tool, custom agent или следовать harness skill.

```mermaid
flowchart TB
    user[Вы] --> main[Main Agent — orchestrator]
    main --> skills["Harness skills /expo-*|/expd-*"]
    main --> task[Task tool: explore / shell / …]
    main --> custom[".cursor/agents/"]
    skills --> workflow[Gates and checkpoints]
    task --> fresh1[Fresh context]
    custom --> fresh2[Fresh context + role prompt]
```

| Роль (логическая) | Реализация | Когда использовать |
|-------------------|------------|-------------------|
| **Planner** | `/expd-spec-init`, `/expd-plan` | Новая фича, неясный scope |
| **Orchestrator** | Phase skill chain + Task tool | По фазе spec package |
| **Explorer** | Ask Mode; Task `explore` | «Где X?» — без правок |
| **Implementer** | Agent Mode inside `/expd-execute` | После Spec Approved |
| **Reviewer** | `expa-review` | Перед merge / embedded в execute |
| **Debugger** | `/expo-debug` | Баг, flaky test |
| **Verifier** | `/expa-verify`; hooks; CI | После изменений |

IDE Plan Mode **не** заменяет Planner harness. Режимы IDE: [01-01-agent-modes-and-workflow.md](01-01-agent-modes-and-workflow.md).

**Debug Mode** (IDE) — runtime evidence; дополняет `/expo-debug`, не заменяет harness skill.

---

## Три механизма делегирования (не путать)

### 1. Task tool — встроенные типы

Агент **сам** выбирает тип при делегировании. Полный список: [04-01](04-01-subagents-and-orchestration.md).

| Type | Назначение | Read-only? |
|------|------------|------------|
| `explore` | Быстрый поиск по codebase | Да |
| `generalPurpose` | Multi-step research | Нет |
| `shell` | Git, npm, CI commands | Нет |
| `ci-investigator` | Разбор failed checks | Да/нет |
| `best-of-n-runner` | Изолированные эксперименты в worktree | Нет |

### 2. `.cursor/agents/` — ваши роли

**Когда:** project-specific expertise (security-reviewer, migration-specialist), onboarding playbook в git.

**Не когда:** generic review/debug — `expa-review`, `/expo-debug`.

**Не единственный канал.** Помимо project/overlay `.cursor/agents/`, harness сам поставляет именованный agent `readonly-reviewer` (`readonly: true`) — изолированный read-only помощник для falsification-проходов `expd-plan` Step 5c и adversarial-ревью `expa-review`, не project-level роль пользователя. Источник — машинный Cursor-плагин (`agents/` в составе `~/.cursor/plugins/local/extra-powers`), но фактически Cursor ищет именованных subagent только в `.cursor/agents/` (проект) и `~/.cursor/agents/` (пользователь) — поверхность плагина в этот скан не входит. Поэтому установщик дополнительно копирует файл плоско в `~/.cursor/agents/`; именно эта копия и делает `/readonly-reviewer` видимым в автодополнении. Не создавайте свой `readonly-reviewer` в `.cursor/agents/` проекта — он уже есть на машинном уровне.

### 3. Harness skills — process

| Нужно | Harness skill |
|-------|---------------|
| Контракт на фичу | `/expd-spec-init` → `/expd-plan` |
| Реализация фазы | `/expd-execute @…/phases/<phase>/` |
| Manual QA plan | `expa-write-tests` |
| Run tests | `/expo-run-tests` |
| Verify | `/expa-verify` |
| Review | `expa-review` |
| Debug | `/expo-debug` |
| Multi-week | Новые фазы в `phases/` + `/expd-execute @…/phases/<phase>/` |

Custom agents **дополняют** process skills project context — не заменяют slash.

---

## Матрица: типичная задача

| Задача | Рекомендация | Почему |
|--------|--------------|--------|
| «Найди all usages сервиса X» | Task `explore` или Ask Mode | Read-only |
| «Спроектируй фичу с нуля» | `/expd-spec-init` → `/expd-plan` → spec approved | Contract before code |
| «Имплементируй по spec» | `/expd-execute @…/specs/<slug>/phases/<phase>/` | Gates + verify |
| «Review перед PR» | `expa-review` | Spec compliance + diff |
| «Падает тест» | `/expo-debug` → `/expa-verify` | Systematic + evidence |
| «Multi-week, много фич» | Фазы в одном package + `/expd-execute @…/phases/<phase>/` | Status per phase |

---

## Когда custom agents **всё ещё** нужны

1. **Project-specific чеклисты** — REST conventions, deprecated API
2. **Onboarding** — shared playbook в git
3. **Узкие роли** — security-reviewer, docs-writer
4. **Required stack** — Context7 + Qdrant ([05-03](05-03-required-stack.md))

## Когда custom agents **не** нужны

- Generic senior developer без отличий от default Agent
- Дублирование `expa-review`, `/expo-debug`, или `/expd-spec-init`
- Multi-week orchestration — фазы в `phases/` + `/expd-execute @…/phases/<phase>/`
- Always-on conventions → **rule**, не agent

---

## Project agents (template)

Шаблон **без** default `.cursor/agents/` — подробно: [04-01](04-01-subagents-and-orchestration.md).

Custom agents — только **project context** (security-reviewer, migration-specialist). Не дублируйте `/expd-spec-init`, `/expd-plan`, `expa-review`, `/expo-debug`.

Оркестрация:

- **`/expd-execute`** — checkpoints; Task на блоках §5 по триггерам — `$EP_HOME/skills/expd-execute/references/subagent-delegation.md`
- **Spec packages** — multi-week по slug и фазе (`phases/02-...`)

См. [08-02-feature-packages.md](08-02-feature-packages.md)

---

## Чеклист

- [ ] Process через harness skills (COOKBOOK), не через plugin skill names
- [ ] Custom agents добавляют **project context**, не дублируют `expa-review`, `/expo-debug`, `/expd-spec-init`
- [ ] Review и debug — slash skills, не custom agents в template

---

**Назад:** [04-01 · Subagents](04-01-subagents-and-orchestration.md) · **Далее:** [05-01 · MCP](05-01-mcp.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
