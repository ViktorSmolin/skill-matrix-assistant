---
paths:
  - "**/*.{ts,tsx}"
  - "**/__tests__/**/*.{ts,tsx}"
  - "**/*.test.ts"
  - "**/*.test.tsx"
---

# TypeScript / Node

Opt-in knowledge pack. Stack-specific; not part of universal Extra Powers machine rules.

## Style

- ES modules (`import`/`export`), not CommonJS (`require`)
- Prefer destructured imports: `import { foo } from 'bar'`
- Strict typing — avoid `any` unless documented
- Match naming of neighboring files; keep functions focused
- Prefer extending existing utilities over duplicates
- Errors: follow patterns in existing `src/lib/` (or project equivalent); no new error libraries without asking

## Public seams (`index.ts`)

### MUST

- `index.ts` — **узкий public seam**: явные named exports только намеренного public API
- Межмодульный импорт — через seam (`index.ts` / documented entry), не через глубокие internals без нужды
- Внутри модуля — из файла, где символ **определён**; не через лишний промежуточный stub
- При переносе export — обновить импорты и **удалить** stub (не seam) в той же задаче

### MUST NOT

- `export * from '…'`
- Ненужные re-export / stub-файлы только с `export { X } from` после рефакторинга
- Barrel «всё подряд» без границы API

### OK

```typescript
// feature/index.ts
export { createOrder } from './create-order';
export type { Order } from './order-types';
```

Исключения: generated, vendor, harness scripts каталоги проекта.

## Vitest layout

- Test-only code **only** in owner `__tests__/` — no colocated `Foo.test.ts` next to `Foo.ts`
- Naming: `Foo.ts` → `__tests__/Foo.test.ts`
- Folder seam: `<FolderName>.ts` → `__tests__/<FolderName>.test.ts`; **не** `__tests__/index.test.ts`
- Scenarios stay as `describe`/`it` inside the owner test file — not `*.happyPath.test.ts`
- Shared fixtures: `fixtures.ts` in that `__tests__/`
- New/changed behavior in covered areas → add/update tests + narrowest run
- Prefer testing pure helpers, parsers, validators, adapters — not thin wrappers
