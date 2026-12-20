# 07. Prompt patterns

**Цель:** писать промпты, которые дают предсказуемый результат от агента.

**Предыдущий:** [06-01-hooks.md](06-01-hooks.md) · **Следующий:** [08-01-spec-driven-dev.md](08-01-spec-driven-dev.md)

---

## Главный принцип

**Plan before code.** Контракт и план живут в harness: `/expd-spec-init` →
`/expd-plan` (утверждённый `spec.md`), затем `/expd-execute`. Не заменяйте
это IDE Plan Mode и не чините «вслепую» десятком follow-up без обновления spec.

---

## Структура эффективного промпта

```markdown
## Goal
[Outcome, не implementation]

## Context
[@files если знаете путь, constraints, ссылка на .extra-powers/specs/<slug>/phases/<phase>/spec.md]

## Constraints
- Do not modify X
- Use existing pattern from Y

## Verification
- Run npm test
- Verify endpoint returns 200
```

---

## Паттерны

### Plan-first (внутри harness)

Перед кодом — утверждённый phase `spec.md` через `/expd-plan`. Если skill
уже запущен, в промпте к нему достаточно outcome + constraints + ссылка на пакет:

```text
Goal: …
Constraints: do not modify auth
Spec: @.extra-powers/specs/<slug>/phases/<phase>/
```

Не предлагайте IDE Plan Mode вместо `/expd-*`.

### Pre-mortem

```text
Before implementing, imagine this feature shipped and users report bugs.
List 5 likely failure modes and how our plan prevents each.
```

### Socratic clarification

```text
Ask me clarifying questions until you are 95% confident you understand the requirements. Do not write code yet.
```

### Role switching

```text
For this API design task, first respond as a security engineer, then as a performance engineer, then synthesize recommendations.
```

### PR review с fix

```text
Review @git:staged changes. For each issue found, fix it directly. Run lint after fixes.
```

Не «найди проблемы» — «найди и исправь».

### Context distillation

При большом контексте:

```text
Here is a lot of background. First, list the 5 most important facts for this task. Then proceed.
```

---

## @-mentions

| Mention | Когда |
|---------|-------|
| `@file.ts` | Знаете exact path |
| `@Branch` | Review current branch |
| `@git:staged` | Pre-commit review |
| `@Past Chats` | Continuation без copy-paste |
| `@rule-name` | Activate specific rule |
| `@docs` | Cursor indexed docs |

**Не тегайте всё** — агент найдёт через search.

---

## Антиpatterns

| ❌ Плохо | ✅ Лучше |
|---------|---------|
| «Fix the bug» | «Fix null pointer in UserService.login when email is empty. Error: [stack trace]» |
| 500 строк контекста | spec package + ссылка |
| «Make it better» | Конкретные acceptance criteria |
| 20 follow-ups на broken impl | Revert → refine plan → retry |
| Повторять rule в каждом prompt | Rule в `.cursor/rules/` |
| «Use best practices» | Ссылка на canonical file в repo |

---

## Когда НЕ писать промпт

| Situation | Alternative |
|-----------|-------------|
| Повторяющийся workflow | Skill |
| Always-on constraint | Rule или AGENTS.md |
| Must-not-ignore gate | Hook |
| Multi-phase project | Spec packages + phase skill chain (`/expd-plan` → `/expd-execute`) |

---

## Debug Mode prompts

```text
Error: [exact message]
Steps to reproduce: 1. ... 2. ...
Expected: X
Actual: Y
Recent changes: @Branch
```

Debug Mode дополняет `/expo-debug` — используйте structured input (repro, expected vs actual).

---

## Чеклист

- [ ] Outcome-first, не implementation-first
- [ ] Constraints explicit
- [ ] Verification criteria в prompt / §6 spec
- [ ] Фичи и планы — через `/expd-*`, не IDE Plan Mode
- [ ] Revert+replan (обновить spec) вместо endless fixes

---

**Назад:** [06-01 · Hooks](06-01-hooks.md) · **Далее:** [08-01 · Spec-driven](08-01-spec-driven-dev.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
