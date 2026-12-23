# Архитектура

**Фаза:** `09-human-description`  
**Spec:** [spec.md](spec.md)

## 1. Обзор

```mermaid
flowchart TD
  UI["CompetenceDetailPage · DescriptionHint"] -->|"POST /api/competences/:id/description/humanize"| Route["Fastify: competenceDetail route"]
  Route --> Matrix["matrix.seed.json (описание, ККО, индикатор)"]
  Route --> Criteria["criteria.seed.json (требования, если есть)"]
  Route --> Service["src/core/humanDescription"]
  Service --> Skill["skills/human-description/SKILL.md"]
  Service --> Cache["APP_DATA_DIR/human-descriptions.json"]
  Service --> Harness["runDshTask · DeepSeek Harness read-only"]
  Harness --> DSH["dsh --profile headless --json -"]
```

Подсказка у знака `!` остаётся тонким UI-адаптером: она не собирает промпт и не знает про DeepSeek Harness напрямую. Ядро `humanDescription` читает app-скил, проверяет кэш, при промахе вызывает существующий `runDshTask`, валидирует JSON и сохраняет только успешный результат.

## 2. Дерево файлов

```text
NEW skills/human-description/SKILL.md
MODIFIED src/core/deepseekHarness/index.ts
NEW src/core/humanDescription/index.ts
MODIFIED src/server/routes/competenceDetail.ts
MODIFIED src/server/app.ts
NEW tests/human-description.test.ts
MODIFIED tests/server-api.test.ts
MODIFIED web/src/api/types.ts
MODIFIED web/src/api/urls.ts
MODIFIED web/src/api/client.ts
MODIFIED web/src/api/index.ts
MODIFIED web/src/pages/CompetenceDetailPage.tsx
MODIFIED web/src/__tests__/urls.test.ts
MODIFIED README.md
MODIFIED CLAUDE.md
NEW preview/screen-human-description.html
NEW preview/README.md
```

## 3. Поток данных

```mermaid
sequenceDiagram
  participant U as Пользователь
  participant D as DescriptionHint
  participant C as web/api/client
  participant A as Fastify POST /api/competences/:id/description/humanize
  participant K as core/humanDescription
  participant H as DeepSeek Harness
  U->>D: наведение / фокус / клик на !
  D->>C: getHumanDescription(8375)
  C->>A: POST /api/competences/8375/description/humanize
  A->>K: humanize(input)
  alt кэш по competenceId + inputHash
    K-->>A: { humanDescription, cached: true, generatedAt }
  else кэша нет
    K->>H: runDshTask(скил + карточка компетенции)
    H-->>K: финальный текст JSON
    K-->>A: { humanDescription, cached: false, generatedAt }
  end
  A-->>C: 200 JSON
  C-->>D: результат
  D-->>U: «Описание простыми словами»
```

### Контракт `POST /api/competences/:id/description/humanize`

- Успех `200`: `{ humanDescription: string, cached: boolean, generatedAt: string }`.
- `400 BAD_REQUEST`: id не положительное целое или у компетенции нет `description`; DSH при этом не вызывается.
- `404 NOT_FOUND`: id отсутствует в `matrix.seed.json`.
- `503 HARNESS_UNAVAILABLE` (нет ключа/DSH), `504 HARNESS_TIMEOUT`, `502 INVALID_RESPONSE` / `HARNESS_ERROR` — те же коды, что и у поиска материалов.
- Вход ядра: `competenceId`, `name`, `category`, `cluster`, `description`, `controlEvaluationTools`, `indicator` и требования из `criteria.seed.json` (если карточка есть). Промпт = текст `skills/human-description/SKILL.md` + JSON карточки компетенции.
- Сервис: `HumanDescriptionService.humanize(input)` возвращает Promise с `HumanDescriptionResult`; `createHumanDescriptionService({ dataDir?, cachePath?, logDir?, skillPath?, env?, timeoutMs?, runner?, now? })`; по умолчанию `cachePath = path.join(dataDir, 'human-descriptions.json')`, `timeoutMs = 120_000`. Параметр `runner`, `skillPath` и часы `now` нужны для детерминированных тестов; маршрут получает сервис через `CreateAppOptions.humanDescriptionService`.
- Ответ DSH: строго `{ "humanDescription": "..." }`; разбор допускает обёртку в markdown-код и отклоняет пустой/некорректный текст.
- Кэш: `APP_DATA_DIR/human-descriptions.json` (формат `{ "8375": { inputHash, humanDescription, generatedAt } }`, ключ — id компетенции), запись атомарная через временный файл и rename; хэш — SHA-256 от текста скила и входных полей; ошибки не кэшируются, повреждённый файл игнорируется и перезаписывается успешным ответом.
- Лог запуска: `APP_DATA_DIR/harness-runs/harness-*.json`; `src/core/deepseekHarness/index.ts` экспортирует общий `writeHarnessLog`, `runDshTask` и `DeepSeekHarnessError`; запись содержит `provider: deepseek_harness`, `operation: human-description`, `competenceId`, `inputHash`, `durationMs`, `sessionId`, `ok`, код/сообщение ошибки; без текста промпта и секретов.

## 4. Решения из spec

См. [spec.md](spec.md) §4: результат показывается в Popover у существующего знака `!`; исходное описание остаётся в блоке и служит fallback; существующая секция «Что требуется» с требованиями и fallback для компетенций без критериев сохраняется в popover; переработка — через app-скил и DeepSeek Harness; кэш в `APP_DATA_DIR`; ответ API различает свежий результат и кэш; пустое описание не вызывает DSH.

## 5. Границы модели

Кэш рассчитан на локальный однопользовательский контур и не является источником правды: при удалении файла или изменении матрицы/скила описание будет сгенерировано заново. Для многопользовательского режима понадобятся общий стор и ограничение частоты вызовов DSH.
