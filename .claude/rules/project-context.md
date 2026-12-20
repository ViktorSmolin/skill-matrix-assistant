# Project Context

Личный помощник по матрице компетенций PRG.FRNT: рабочие задачи → доказательства, прогресс до цели. Стек: TypeScript 5 strict ESM, Node 22.12+, Vitest; CLI-first JSON; Fastify API, Docker и веб-интерфейс React 19 + Vite (`web/`).

Канон: `matrix.seed.json`, `criteria.seed.json`; логика — `APP_SCHEME.md`, MVP — `SYSTEM_DESIGN.md`. `src/core/` не зависит от CLI/HTTP. `SMOLIN_COMPETENCIES.md`, `CRITERIA_CATALOG.md` — генерируемые.

## No-Go Zones

- `sources/prod/`, `.env*`, runtime JSON, `packs/`, `llm-runs/` — персональные данные/секреты: не коммитить и не в LLM.
- Только рабочие проекты; pet не засчитывается; автоподтверждения нет.
