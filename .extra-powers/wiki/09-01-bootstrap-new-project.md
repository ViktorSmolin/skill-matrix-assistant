# 09. Bootstrap — новый проект

**Цель:** понять **что делает** bootstrap проекта — не пошаговый setup.

**Required stack:** [05-03-required-stack.md](05-03-required-stack.md) · internal overlay engine: `$EP_HOME/scripts/install/README.md`
**Предыдущий:** [08-06-agent-work-journal.md](08-06-agent-work-journal.md) · **Следующий:** [09-02-bootstrap-existing-project.md](09-02-bootstrap-existing-project.md)

---

## Два уровня setup

| Уровень | Что это |
|---------|---------|
| **Machine plugin** | Ручная установка или update plugin по инструкции канала поставки. Machine runtime остаётся только в plugin. |
| **Project setup** (этот документ) | Открыть app → `/expo-init`: overlay из `harness-source`, project setup и первый Qdrant |

Потребитель: вручную установить или обновить machine plugin → открыть app →
`/expo-init`. Открытый workspace extra-powers не нужен.

---

## Что такое project bootstrap (`/expo-init`)

`/expo-init` — skill с machine refresh и write-boundary, зависящим от режима.
Сразу после machine preflight, до overlay, агент вызывает `sync-harness`: общая
коллекция harness docs обновляется только при новом fingerprint. Тот же
`sync-harness` вызывает `/expd-qdrant`. Затем dry-run overlay из
`harness-source`. **First-run:** отдельный overlay approve → apply → отдельный
Phase A approve. **Update (A-only):** один confirm на реальные записи (overlay +
известный Phase A diff; keep кастомных rules — не поломка); no-op без confirm.
Режим (first-run / update / audit / meta-to-project) определяется по контексту;
CLI-флаги не нужны.

| Phase | Что происходит |
|-------|----------------|
| Machine refresh `/expo-init` | `sync-harness` до overlay; `updated` → `expa-eval target=harness`; `current` пропускает harness ingest/eval. `/expd-qdrant` вызывает тот же `sync-harness` |
| Overlay `/expo-init` | Dry-run из `<EP_HOME>/harness-source` → first-run: preview/approve; update: один confirm если есть записи → apply (keep ≠ merge-STOP) |
| Phase A `/expo-init` | First-run: rules/`config.project.json` → отдельный preview/approve; README create-if-missing отдельно; затем Qdrant. Update: Phase A в том же confirm; сюрприз после apply → новый STOP |
| Повторный `/expo-init` | A-only update: один confirm / silent no-op; living project files keep; harness collection — при новом fingerprint |
| Drift check | `/expo-scan` пишет итог для человека (нужен ли `/expo-init`); при устаревшем overlay направляет туда, сам не пишет |
| Fork template | Замена template-текста в AGENTS.md / README (meta-to-project по смыслу) |
| Later re-index | `/expd-qdrant` — project и машинная harness-коллекция; overlay не inject |
| First session | [COOKBOOK](../README.md#неясно-с-чего-начать) → `/expo-autopilot` (фича) или `/expo-debug` (баг); ручной старт `/expd-spec-init` |

---

## Что кастомизируется

| Артефакт | Типичные правки |
|----------|-----------------|
| `AGENTS.md` | Build/test, structure, policies |
| `project-context.mdc` | Stack, no-go zones |
| `communication.mdc` | **Russian** user-facing output (alwaysApply) |
| `code-style.mdc` | Globs под ваш язык |
| `DESIGN.md` (optional) | Greenfield без Figma: copy [DESIGN.md.stub](../specs/_template/DESIGN.md.stub) → project root; lint `npx -p @google/design.md designmd lint DESIGN.md`; `/expd-qdrant` |
| `$EP_HOME/scripts/qdrant/config.json` | Machine-owned core infra |
| `.extra-powers/scripts/qdrant/config.project.json` | Project index paths — **never synced from core** |

Rules `context7.mdc` и `qdrant-rag.mdc` — чаще оставляют без изменений. Context7 MCP — global (Cursor marketplace), не в repo.

---

## Что делает `/expo-init` (по ситуации)

| Ситуация | Поведение |
|----------|-----------|
| Первый запуск | Overlay preview/approve/apply → Phase A preview/approve → rules + AGENTS + Qdrant |
| Rules уже есть, «обнови/дополни» | A-only: один confirm на записи (keep кастомных rules) или silent no-op |
| «Сделай audit rules» | Только audit-проход |
| Template AGENTS после fork | Meta-to-project |
| Только re-index docs | Не init → `/expd-qdrant` |

Подробности: `$EP_HOME/skills/expo-init/SKILL.md`.

---

**Назад:** [08-06 · Журнал агентской работы](08-06-agent-work-journal.md) · **Далее:** [09-02 · Bootstrap existing](09-02-bootstrap-existing-project.md) · [Оглавление](README.md)

*Актуализация: июль 2026*
