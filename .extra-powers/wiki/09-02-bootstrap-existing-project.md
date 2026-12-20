# 09. Bootstrap — существующий проект

**Цель:** incremental adoption без disruption.

**Setup (copy + commands):** `$EP_HOME/scripts/install/README.md` · stack: [05-03-required-stack.md](05-03-required-stack.md)
**Предыдущий:** [09-01-bootstrap-new-project.md](09-01-bootstrap-new-project.md) · **Следующий:** [10-01-advanced.md](10-01-advanced.md)

---

## Strategy: ROI order

1. **AGENTS.md** — highest portability
2. **Security rule** — prevent costly mistakes
3. **Skills** — replace repeated prompts
4. **Full harness** — `.cursor/` + `.extra-powers/`
5. **Required stack** — Context7 + Qdrant ([05-03](05-03-required-stack.md))

---

## Phase 0: Machine plugin + project setup (Day 0)

Установите или обновите machine plugin вручную, откройте **target** и
выполните:

```text
/expo-init
```

Сначала агент на **update** молча собирает dry-run и известный Phase A diff,
затем — если есть что записать — **один** confirm («запишем / не трогаем»;
кастомные project rules по умолчанию **keep**, не поломка). Blind overwrite
запрещён. Отдельный Phase A approve на update не требуется; сюрприз-записи
после apply — новый STOP. На **first-run** по-прежнему: overlay preview →
approve → apply, затем отдельный Phase A preview/approve; protected conflict
без решения человека останавливает для merge.
`config.project.json` при update не перезаписывается без diff в confirm.

После update: audit в target; если менялся corpus, агент запускает
`sync-project --if-stale --json`. Затем probe `collection-status`: при
`missing`/`empty` — один confirm поднять project-индекс (лёгкий Phase B) или
отказ → единственный `/expd-qdrant`; при `ready` и `needs-recreate` — только
`/expd-qdrant`. На first-run Phase B уже индексирует до финального probe.

**Опционально после setup:** `/expo-scan` — повторяемая read-only
проверка дрейфа, отчёт и память в `.extra-powers/project/scan/`. При `stale`
точный handoff — `/expo-init`; scan не применяет overlay.

Внутренний overlay engine: `$EP_HOME/scripts/install/README.md`.

---

## Phase 1: AGENTS.md (Day 1)

Заполните build/test/lint в `AGENTS.md`; существующий файл `/expo-init`
объединяет только после Phase A preview и approve.
Test: «Read AGENTS.md and summarize how to build and test.»

---

## Phase 2: Audit legacy config (Day 1–2)

| Legacy | Action |
|--------|--------|
| `.cursorrules` | Migrate → `.cursor/rules/*.mdc`, delete |
| `.cursor/commands/*.md` | `/migrate-to-skills` |
| Monolithic rules | Split by concern |

---

## Phase 3: Rules (Day 2)

```text
/expo-init @AGENTS.md
```

Если rules уже есть — напишите в том же сообщении «audit» и/или правки для merge; агент сам выберет фазу.

Add `security.mdc`, `project-context.mdc` with real no-go zones.  
alwaysApply < 2000 tokens.

---

## Phase 4: Skills + RAG (Week 1–2)

Top 3 repeated workflows → skills.  
Context7 + Qdrant CLI — [05-02-mcp-catalog.md](05-02-mcp-catalog.md) (зачем, не setup).

```text
/expd-qdrant
```

Hooks — opt-in: `$EP_HOME/hooks/README.md`.

---

## Phase 5: Methodology (Week 2+)

Освойте harness process skills ([README.md](../README.md)) · spec packages для фич > 1 day · required stack — Context7 + Qdrant ([05-03](05-03-required-stack.md)).

---

**Назад:** [09-01 · Bootstrap new](09-01-bootstrap-new-project.md) · **Далее:** [10-01 · Advanced](10-01-advanced.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
