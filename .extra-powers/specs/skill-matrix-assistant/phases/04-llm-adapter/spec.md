# Спецификация

**Статус:** Approved  
**Пакет:** `.extra-powers/specs/skill-matrix-assistant/`

**Стиль:** канон стиля — 08-02 «Стиль spec (фазы)» — [08-02](../../../../wiki/08-02-feature-packages.md).

**Уровень:** фаза — результат (§1), как делать (§4–5), проверка (§6), оценка трудозатрат (§7). Результат целиком — [../../context.md](../../context.md).

Ссылки: [index.md](index.md) · [purpose.md](purpose.md) · [analysis.md](analysis.md) · [architecture.md](architecture.md) · [status.md](status.md)

---

## 1. Результаты

- [x] В `src/core/llm` есть `PromptRegistry` (`match-task@1.0.0`), `GatewayProvider`, `createProvider(env)`, redaction перед промптом и валидатор ответа (id из кандидатов, схема, цитаты — подстроки задачи).
- [x] Каждый вызов LLM пишет `LlmRun` в `APP_DATA_DIR/llm-runs/runId.json` (успех и ошибка), с `inputHash` без секретов.
- [x] `scoreMatchesWithLlm` возвращает `{ok:true,matches}` или `{ok:false,error}` без исключений.
- [x] CLI `match task <taskId> --llm [--json]` при настроенном `LLM_BASE_URL`/`LLM_MODEL` использует валидированный ответ LLM; без настроенного провайдера или при ошибке/невалидном ответе завершается ненулевым exit с понятной ошибкой в stderr (без подмены результата). Обычный `match task` без `--llm` не меняется.

## 2. Область

### Делаем

- `GatewayProvider` (OpenAI-совместимый fetch по env `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`, `LLM_TIMEOUT_MS`) и `createProvider`.
- `PROMPT_REGISTRY` с `match-task@1.0.0`; redaction через `redactText`; sha256 `inputHash`; `LlmRun`-лог.
- Валидатор; CLI-флаг `--llm` для `match task`; unit-тесты с in-memory stub-провайдером; обновление `CLAUDE.md`.

### Не делаем

- Mock-провайдер и любой env-режим имитации LLM.
- Автоматический fallback на детерминированный матчер в команде `--llm`.
- LLM для `plan`/`pack`, Learning Coach, эмбеддинги; реальные сетевые вызовы в тестах.

## 3. Ограничения

- **Стек:** существующий TS strict ESM + Node 22 + Vitest; runtime-зависимостей нет (fetch встроен в Node 22).
- **Безопасность:** в промпт уходит только redacted-текст задачи и до 5 карточек критериев; ключ только из env; в `LlmRun` без API-ключа и секретов.
- **Совместимость:** контракт `MatchSuggestion` фазы 02; команда без `--llm` сохраняет прежнее поведение.
- **Производительность:** таймаут gateway ≤ `LLM_TIMEOUT_MS` (default 30000); один вызов на задачу.

## 4. Решения

| Решение | Выбор | Почему |
|---------|-------|--------|
| Провайдер в продукте | Только `GatewayProvider` (OpenAI-совместимый `/chat/completions`, approved harness/DeepSeek Harness) | Реальная LLM; никакой имитации в продукте |
| Нет доступа к LLM | `createProvider`/`--llm` бросают/печатают «LLM недоступна: задайте LLM_BASE_URL и LLM_MODEL», exit ≠ 0 | Нет доступа — не работаем; без тихой подмены |
| Тесты | In-memory stub `LlmProvider` внутри `tests/llm.test.ts` | Проверка адаптера без сети и без mock-режима продукта |
| `matches: []` | Валидный ответ LLM → `ok:true, matches:[]`; CLI печатает `[]` и exit 0 | Пустой список — осознанный ответ модели, а не повод подменять |
| Ошибка/невалидный ответ | `scoreMatchesWithLlm` → `ok:false` + `LlmRun.ok=false`; CLI `--llm` печатает ошибку и exit ≠ 0 | Честность: не выдавать сбой LLM за результат |
| PromptRegistry | Явный объект `PROMPT_REGISTRY` с ключом `match-task` (`id`, `version`, `build`) | Версия промпта фиксируется в коде и логах |
| Redaction | `redactText` по полям задачи и артефактов до промпта | Секреты не уходят в модель/логи |

## 5. Задачи

- [ ] Создать `src/core/llm/providers.ts`: `LlmProvider`, `LlmNotConfiguredError`, `GatewayProvider`, `createProvider(env = process.env)`; проверка обязательных env без сетевых вызовов при создании.
- [ ] Создать `src/core/llm/index.ts`: `PROMPT_REGISTRY` (`match-task@1.0.0`), `validateLlmMatches`, `writeLlmRun`, `scoreMatchesWithLlm`; redaction через `redactText`, `inputHash` через `node:crypto` sha256, лог в `APP_DATA_DIR/llm-runs/runId.json` в `finally`.
- [ ] Подключить `--llm` в `src/cli/match.ts` для `match task`: `createProvider`; кандидаты — карточки детерминированных матчей (если пусто — первые 5 карточек `criteria.seed.json`); при `ok:true` вывести массив `MatchSuggestion` (с `competenceName` из карточки, `matrixVersion` из `loadMatrixSeed().version`), при `ok:false`/исключении — ошибка в stderr и exit 1; `--json` печатает JSON.
- [ ] Тесты `tests/llm.test.ts` (in-memory stub-провайдер: успех, невалидный id, невалидная цитата, ошибка провайдера, redaction в промпте, `PROMPT_REGISTRY`, `LlmRun`-файл, `createProvider` без env бросает ошибку) и `tests/cli-llm.test.ts` (без `LLM_BASE_URL`/`LLM_MODEL`: exit ≠0 и «LLM недоступна» в stderr; обычный `match task` без `--llm` по-прежнему работает).
- [ ] Обновить `CLAUDE.md`: `match task <id> --llm`, env `LLM_BASE_URL/LLM_MODEL/LLM_API_KEY/LLM_TIMEOUT_MS`, правило «без LLM доступа `--llm` не работает».

## 6. Проверка

```bash
npm run typecheck
npm test
node -e "const {spawnSync}=require('node:child_process'); const r=spawnSync(process.execPath,['--import','tsx','src/cli/index.ts','match','task','AB#1001','--llm','--json'],{env:{...process.env,LLM_BASE_URL:'',LLM_MODEL:''},encoding:'utf8'}); console.log(r.status, r.stderr.trim())"
```

### Критерии приёмки

- [ ] [auto] `npm run typecheck` — exit 0.
- [ ] [auto] `tests/llm.test.ts`: stub-провайдер с валидным JSON возвращает `ok:true` и нормализованные матчи; пустой `matches:[]` → `ok:true, matches:[]`; ответ с чужим `competenceId` → `ok:false`; цитата, отсутствующая в задаче → `ok:false`; исключение провайдера → `ok:false` без throw; в пользовательском промпте пароль/токен замаскированы; после каждого вызова создан `llm-runs/runId.json` с `inputHash` и `ok`.
- [ ] [auto] `tests/llm.test.ts`: `PROMPT_REGISTRY['match-task']` имеет `id='match-task'`, `version='1.0.0'`, `build` возвращает непустые `system` и `user`; `createProvider({})` бросает `LlmNotConfiguredError` с текстом «LLM недоступна», `createProvider({LLM_BASE_URL:'http://invalid',LLM_MODEL:'m'})` создаёт `GatewayProvider` без сетевого вызова при создании.
- [ ] [auto] `tests/cli-llm.test.ts` (временный `APP_DATA_DIR`, `APP_CRITERIA_PATH`, без `LLM_BASE_URL`/`LLM_MODEL`): `match task AB#1001 --llm --json` — exit ≠ 0, stderr содержит «LLM недоступна»; `match task AB#1001 --json` без `--llm` — exit 0 и массив с 8375.
- [ ] [auto] `npm test` — все файлы зелёные (не менее 30 тестов суммарно).

## 7. Оценка трудозатрат

- **Ручная разработка (оценка), часы:** 12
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
