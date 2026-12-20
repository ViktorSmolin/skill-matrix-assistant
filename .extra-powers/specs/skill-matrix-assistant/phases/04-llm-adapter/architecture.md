# Архитектура

**Фаза:** `04-llm-adapter`  
**Spec:** [spec.md](spec.md)

## 1. Обзор

```mermaid
flowchart TD
  CLI["CLI match task --llm"] --> Llm["core/llm (scoreMatchesWithLlm)"]
  Llm --> Prompt["PromptRegistry match-task@1.0.0"]
  Llm --> Red["redactText"]
  Llm --> Prov["LlmProvider: GatewayProvider"]
  Llm --> Val["валидатор id/цитат/схемы"]
  Llm --> Run["LlmRun → llm-runs/runId.json"]
  Prov --> Net["fetch LLM_BASE_URL/chat/completions"]
```

## 2. Дерево файлов

```text
NEW src/core/llm/providers.ts
NEW src/core/llm/index.ts
MODIFIED src/cli/match.ts             # флаг --llm, ошибка без LLM
NEW tests/llm.test.ts
NEW tests/cli-llm.test.ts
MODIFIED CLAUDE.md
```

## 3. Поток данных

```mermaid
sequenceDiagram
  participant U as Пользователь
  participant CLI as CLI match --llm
  participant L as core/llm
  participant P as GatewayProvider
  participant F as llm-runs/
  U->>CLI: match task AB#1001 --llm --json
  CLI->>L: createProvider(env)
  alt провайдер не настроен
    CLI-->>U: ошибка «LLM недоступна», exit != 0
  else настроен
    CLI->>L: scoreMatchesWithLlm(task, candidates, provider)
    L->>L: redaction + prompt + inputHash
    L->>P: complete(system, user)
    P-->>L: JSON или ошибка
    L->>L: валидация
    L->>F: записать LlmRun
    L-->>CLI: matches | error
    CLI-->>U: JSON массив или ошибка с exit != 0
  end
```

## 4. Контракты

`LlmProvider`:
- поля `name`, `model` — строки; метод `complete(input)` принимает `{system, user}` (строки) и возвращает Promise со строкой ответа.

`GatewayProvider`:
- `LLM_BASE_URL` (обязателен), `LLM_MODEL` (обязателен), `LLM_API_KEY` (опционален для локальных шлюзов, передаётся только в заголовке), `LLM_TIMEOUT_MS` (default 30000).
- POST `${LLM_BASE_URL}/chat/completions` с `{ model, temperature: 0, messages: [{role:'system',content},{role:'user',content}] }`; ответ — `choices[0].message.content` строкой; ошибка HTTP/таймаута → reject.
- `createProvider(env = process.env)`: если `LLM_BASE_URL`/`LLM_MODEL` не заданы → бросает `LlmNotConfiguredError` с сообщением «LLM недоступна: задайте LLM_BASE_URL и LLM_MODEL»; иначе возвращает `GatewayProvider`.

`PromptRegistry`:
- объект `PROMPT_REGISTRY` в `src/core/llm/index.ts`; ключ `match-task` → `{ id: 'match-task', version: '1.0.0', build(input): {system, user} }`.
- `build` получает redacted задачу (title, description, acceptanceCriteria, artifacts summary) и до 5 карточек критериев (id, name, threshold, taskChecklist, evidencePackage, candidateTaskSignals); требует JSON `{"matches":[{competenceId,verdict,confidence,matchedCriteria,missingEvidence,evidenceQuotes}]}`.

`LlmDecision` / валидатор:
- `competenceId` только из переданных кандидатов;
- `confidence` число 0..100; `verdict` ∈ `needs_evidence|ready_for_review`;
- `matchedCriteria`, `missingEvidence`, `evidenceQuotes` — массивы строк;
- каждая цитата `evidenceQuotes` — подстрока redacted-текста задачи; пустой `matches` допустим (`ok:true, matches:[]`).

`LlmRun`:
- `{ runId, provider, model, promptId, promptVersion, inputHash, taskId, createdAt, latencyMs, ok, error?, responseCount? }` — пишется в `APP_DATA_DIR/llm-runs/runId.json` в `finally` (и при ошибке), без API-ключа и без сырого секретного текста.

`scoreMatchesWithLlm(task, candidates, provider, opts)`:
- возвращает `{ ok: true, matches, runId, inputHash }` или `{ ok: false, error, runId }`; ошибки провайдера/валидации перехватываются и отражаются в `ok:false` + `LlmRun.ok=false`.

## 5. Границы модели

В продукте один реальный провайдер — `GatewayProvider` (через него подключается одобренный шлюз/DeepSeek Harness). Mock-провайдера в продукте и CLI нет. Тесты используют in-memory stub, передаваемый напрямую в `scoreMatchesWithLlm`; CLI `--llm` без настроенного провайдера завершается ошибкой и не подменяет вывод детерминированным результатом (он доступен отдельной командой без `--llm`).
