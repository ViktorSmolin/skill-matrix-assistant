const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'sources', 'prod') + path.sep;
const outJson = path.join(rootDir, 'criteria.seed.json');
const outMd = path.join(rootDir, 'CRITERIA_CATALOG.md');
const matrixPath = path.join(rootDir, 'matrix.seed.json');

const load = (f) => {
  const raw = JSON.parse(fs.readFileSync(dataDir + f, 'utf8'));
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
};

let spec;
let matrixRelease = '11.12.2026';
if (fs.existsSync(matrixPath)) {
  // Канонический seed, обновляемый через tools/import-matrix.js (поддерживает новую матрицу в формате xlsx/JSON).
  const matrix = JSON.parse(fs.readFileSync(matrixPath, 'utf8'));
  matrixRelease = matrix.version || matrixRelease;
  spec = matrix.competencies.map((c) => ({
    id: c.id,
    competence_name: c.name,
    is_actual: c.isActual !== false,
    cluster_type: { cluster_type: c.category },
    cluster: { cluster_name: c.cluster },
    levels: c.levels,
    description: c.description,
    check: c.controlEvaluationTools,
    indicator: c.indicator,
    artifacts: c.usefulResources,
  }));
} else {
  spec = load('specialization.json');
}
const emp = load('competences.json');
const empById = new Map(emp.map((e) => [e.competence.id, e]));

const ids = [
  8375, 8374, 8377, 8379, 8373, 8376, 8378, 8380, 8381, 8407, 8408,
  8333, 8330, 8328, 8371, 8326, 8338, 8349,
];

const levelOrder = ['Trainee', 'Junior', 'Junior+', 'Middle', 'Middle+', 'Senior'];

const derived = {
  8375: {
    criterionType: ['метрика', 'артефакт'],
    threshold: '100% AI-assisted задач выше согласованного порога сложности имеют сохранённую спецификацию; все acceptance criteria имеют проверку',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: [
      'Спецификация: цель, контекст, acceptance criteria, ограничения, non-goals, тесты, definition of done',
      'harness-log (лог AI-ассистента)',
      'PR со ссылкой на задачу/спецификацию',
      'Тесты или проверки к каждому acceptance criterion',
    ],
    taskChecklist: [
      'Задача из рабочего проекта и рабочего трекера',
      'Спецификация сохранена до генерации кода (в задаче или репозитории)',
      'Каждое acceptance criterion имеет тест или проверку',
      'В PR/harness-log видно, что реализация шла по спецификации',
      'Зафиксирован порог сложности и выборка AI-assisted задач за период',
    ],
    dataSources: ['Azure Boards / TFS (ID задачи, описание, acceptance criteria)', 'Git/PR', 'CI-ран', 'лог AI harness'],
    questionsForApprover: [
      'Какой порог сложности считается «свыше согласованного»?',
      'Где фиксировать спецификацию: в задаче, в репозитории или отдельным документом?',
      'Какие задачи включаются в выборку 100% AI-assisted задач?',
    ],
    candidateTaskSignals: ['спецификация', 'acceptance criteria', 'spec-driven', 'AI-assisted', 'harness-log', 'definition of done'],
    notCounted: ['pet-проект', 'код без сохранённой спецификации', 'задача без acceptance criteria'],
  },
  8374: {
    criterionType: ['метрика', 'процесс', 'артефакт'],
    threshold: '100% AI-generated diff проходит те же gates, что ручной код; 0 merge с неработающими/выдуманными API; код трассируется к требованиям',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: [
      'AI-транскрипт/лог',
      'PR с diff',
      'CI: build, typecheck, tests, lint, security',
      'Результаты ручной проверки минимум по 3 задачам',
    ],
    taskChecklist: [
      'AI-изменения прошли те же quality gates, что и ручной код',
      '0 merge с неработающими или выдуманными API',
      'Автор может объяснить и протрассировать изменения к требованиям',
      'Проверены diff, типы, зависимости, безопасность, доступность и локальные правила',
      'Есть ручная проверка минимум по 3 задачам',
    ],
    dataSources: ['Git PR', 'CI', 'AI-транскрипт/лог', 'Azure Boards задача'],
    questionsForApprover: [
      'Какие gates обязательны для AI-generated diff в проекте?',
      'Достаточно ли CI + code review или нужен отдельный чек-лист ручной проверки?',
    ],
    candidateTaskSignals: ['AI-generated', 'diff', 'typecheck', 'tests', 'lint', 'security', 'manual review', 'проверка AI-кода'],
    notCounted: ['pet-проект', 'AI-код, принятый без проверки diff и CI', 'задача без ссылки на транскрипт/PR'],
  },
  8377: {
    criterionType: ['метрика', 'артефакт'],
    threshold: '≥80% обязательных критериев выполнено первой проверяемой итерацией; ≤2 корректирующих итерации до валидного решения',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: [
      'Сохранённые промпты: роль, контекст, ограничения React/TS, формат результата, критерии качества, примеры',
      'Сравнение результата минимум по 3 задачам',
      'Ссылки на PR/задачи',
    ],
    taskChecklist: [
      'Промпт структурирован: роль, контекст, ограничения React/TS, формат, критерии, примеры',
      'Для ≥3 рабочих задач сохранены промпты и результаты',
      'Посчитана доля обязательных критериев, выполненных с первой итерации (≥80%)',
      'Число корректирующих итераций до валидного решения ≤2',
    ],
    dataSources: ['Сохранённые промпты', 'PR/задачи', 'лог итераций AI harness'],
    questionsForApprover: [
      'Какие критерии считать обязательными для первой итерации?',
      'Нужно ли сравнивать разные модели/промпты или достаточно 3 задач?',
    ],
    candidateTaskSignals: ['prompt', 'промпт', 'итерация', 'критерии качества', 'React/TS constraints'],
    notCounted: ['pet-проект', 'промпт без сохранённого результата', 'одна итерация без сравнения по 3 задачам'],
  },
  8379: {
    criterionType: ['метрика', 'процесс', 'артефакт'],
    threshold: '100% запусков соблюдают разрешённую область; destructive actions требуют подтверждения; итог проходит CI без ручного сокрытия ошибок',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: [
      'Конфигурация репозитория: repo instructions, tool permissions, checkpoints, plan/implement/test/review-loop',
      'Логи минимум 3 агентных запусков',
      'PR и успешный CI',
    ],
    taskChecklist: [
      'Настроены repo instructions и tool permissions',
      'Есть checkpoints и разделение plan/implement/test/review',
      'В логах ≥3 агентных запусков видно соблюдение разрешённой области',
      'Destructive actions требуют подтверждения',
      'CI проходит без ручного сокрытия ошибок',
    ],
    dataSources: ['Конфигурация репозитория', 'логи агентных запусков', 'PR', 'CI'],
    questionsForApprover: [
      'Какие инструменты и агентные режимы считаются одобренным harness в проекте?',
      'Минимум 3 запуска — за какой период и на каких задачах?',
    ],
    candidateTaskSignals: ['agentic workflow', 'harness', 'repo instructions', 'tool permissions', 'checkpoint', 'plan/implement/test/review', 'destructive actions'],
    notCounted: ['pet-проект', 'запуски без логов и конфигурации', 'автономные destructive actions без подтверждения'],
  },
  8373: {
    criterionType: ['метрика', 'процесс', 'артефакт'],
    threshold: '100% AI-assisted задач используют одобренный инструмент; 0 секретов/закрытых данных; область изменений соответствует задаче',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: ['Логи harness', 'PR', 'security/secret scan реальных задач'],
    taskChecklist: [
      'Используется только одобренный IDE/CLI/agent harness',
      'Нет передачи секретов и закрытых данных',
      'Ограничены инструменты и область изменений',
      'Diff соответствует задаче, лишние файлы не затронуты',
      'Приложены логи harness, PR и security/secret scan',
    ],
    dataSources: ['Логи harness', 'Git PR', 'security/secret scan', 'Azure Boards задача'],
    questionsForApprover: [
      'Какие harness/инструменты считаются одобренными?',
      'Какие правила передачи кода и данных действуют в компании?',
    ],
    candidateTaskSignals: ['harness', 'secret scan', 'security scan', 'tool permissions', 'approved tool', 'scope diff'],
    notCounted: ['pet-проект', 'использование неодобренного инструмента', 'утечка секретов или закрытых данных'],
  },
  8376: {
    criterionType: ['метрика', 'процесс', 'артефакт'],
    threshold: '≥80% задач без полного перезапуска контекста; нерелевантные изменения <10% diff и удалены до merge',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: [
      'Логи минимум 3 задач: выбор файлов/документации, шаги, запреты, критерии остановки',
      'Соответствующие PR',
    ],
    taskChecklist: [
      'Выбраны релевантные файлы и документация',
      'Работа разбита на проверяемые шаги',
      'Явно заданы запреты и критерии остановки',
      'Diff ограничен; нерелевантные изменения <10% и удалены до merge',
      '≥80% задач завершены без полного перезапуска контекста',
    ],
    dataSources: ['Логи задач AI harness', 'Git PR', 'Azure Boards задача'],
    questionsForApprover: [
      'Как измеряется «полный перезапуск контекста»?',
      'Нужно ли фиксировать логи в отдельном шаблоне?',
    ],
    candidateTaskSignals: ['context', 'декомпозиция', 'diff', 'шаги', 'критерии остановки', 'relevant files'],
    notCounted: ['pet-проект', 'логи без привязки к PR/задаче', 'выход за область задачи'],
  },
  8378: {
    criterionType: ['метрика', 'артефакт'],
    threshold: '≥2 функций за период; после начала реализации ≤10% acceptance criteria добавлено из-за пропусков автора',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: [
      'Спецификации комплексных функций: контракты, state model, edge cases, миграция, security, performance, observability, test plan',
      'Реализация функции, затрагивающей минимум 3 модуля или внешний контракт',
    ],
    taskChecklist: [
      '≥2 комплексные функции за период',
      'В спецификации есть контракты, state model, edge cases, миграция, security/performance/observability и test plan',
      'Функция затрагивает ≥3 модуля или внешний контракт',
      'После старта реализации добавлено ≤10% acceptance criteria из-за пропусков',
    ],
    dataSources: ['Спецификации в репозитории/задаче', 'PR', 'Azure Boards задача', 'тесты'],
    questionsForApprover: [
      'Что считается комплексной функцией и отчётным периодом?',
      'Где хранить спецификации проектирования?',
    ],
    candidateTaskSignals: ['complex feature', 'контракт', 'state model', 'edge cases', 'миграция', 'test plan', 'observability', '3 modules'],
    notCounted: ['pet-проект', 'спецификация одной простой функции', 'спецификация без реализации'],
  },
  8380: {
    criterionType: ['метрика', 'артефакт'],
    threshold: '≥10 репрезентативных кейсов; повторный pass rate ≥90%; регрессии harness/prompts блокируются CI или фиксируются',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: [
      'Eval-набор в репозитории: ≥10 кейсов и автопроверки build/typecheck/tests/lint/security/diff constraints',
      'Отчёт минимум двух запусков/вариантов',
    ],
    taskChecklist: [
      'Набор ≥10 репрезентативных кейсов в репозитории',
      'Автопроверки: build, typecheck, tests, lint, security, diff constraints',
      'Повторный pass rate ≥90%',
      'Регрессии harness/prompts блокируются CI или фиксируются',
      'Есть отчёт минимум двух запусков/вариантов (сравнение моделей/промптов)',
    ],
    dataSources: ['Репозиторий eval-набора', 'CI', 'отчёты запусков/сравнений'],
    questionsForApprover: [
      'Какие кейсы репрезентативны для проекта?',
      'Где хранить отчёты и как считать pass rate?',
    ],
    candidateTaskSignals: ['evals', 'eval set', 'pass rate', 'regression', 'benchmark', 'prompts comparison'],
    notCounted: ['pet-проект', 'набор <10 кейсов', 'разовый ручной прогон без повторяемости'],
  },
  8381: {
    criterionType: ['метрика', 'артефакт', 'процесс'],
    threshold: '100% AI-assisted изменений трассируются к спецификации и проверкам; отсутствуют неаудируемые автономные merge/deploy',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: [
      'ADR/стандарт: делегируемые действия, human checkpoints, provenance, хранение логов, threat model, fallback',
      'Применение минимум на одном рабочем проекте',
    ],
    taskChecklist: [
      'Определено, какие действия можно делегировать ИИ',
      'Описаны обязательные точки человеческой проверки',
      'Настроены provenance, хранение логов, threat model и fallback',
      '100% AI-assisted изменений трассируются к спецификации и проверкам',
      'Нет неаудируемых автономных merge/deploy',
    ],
    dataSources: ['ADR/стандарт в репозитории', 'PR', 'CI', 'логи harness'],
    questionsForApprover: [
      'Нужен ли отдельный ADR или допустим раздел в docs проекта?',
      'Какие логи и provenance обязательны для аудита?',
    ],
    candidateTaskSignals: ['ADR', 'standard', 'provenance', 'human checkpoint', 'fallback', 'threat model', 'traceability'],
    notCounted: ['pet-проект', 'документ без применения на рабочем проекте', 'автономные merge/deploy без аудита'],
  },
  8407: {
    criterionType: ['метрика', 'процесс', 'артефакт'],
    threshold: 'Закрытые данные не покидают разрешённый контур; запросы аудируются; availability/cost укладываются в установленный бюджет',
    period: 'отчётный период / период пилота (уточнить у проверяющего)',
    evidencePackage: [
      'Рабочий pilot/production integration: одобренная модель или gateway',
      'Threat model',
      'Логи/аудит запросов, лимиты, fallback, метрики availability/cost',
    ],
    taskChecklist: [
      'Развёрнута/интегрирована одобренная модель или gateway',
      'Настроены контроль данных, логирование, лимиты и fallback',
      'Закрытые данные не покидают разрешённый контур',
      'Запросы аудируются',
      'Availability/cost укладываются в бюджет; есть threat model',
    ],
    dataSources: ['Репозиторий интеграции/gateway', 'логи и аудит', 'метрики availability/cost', 'threat model'],
    questionsForApprover: [
      'Какие модель, контур и бюджет считаются одобренными?',
      'Какой срок пилота и какие метрики availability/cost фиксировать?',
    ],
    candidateTaskSignals: ['local model', 'gateway', 'private AI', 'data boundary', 'audit', 'fallback', 'budget', 'threat model'],
    notCounted: ['pet-проект', 'использование внешней модели без контроля данных', 'пилот без threat model и логов'],
  },
  8408: {
    criterionType: ['метрика', 'артефакт', 'процесс'],
    threshold: 'Tool имеет allowlist операций, тесты и audit log; используется не менее месяца без high-severity инцидентов',
    period: 'не менее 1 месяца использования (уточнить период фиксации)',
    evidencePackage: [
      'Код инструмента: repo tool / MCP-сервер / скрипт',
      'Permission model / allowlist операций',
      'Тесты и audit log',
      'Подтверждение использования ≥1 месяца минимум одним рабочим проектом',
    ],
    taskChecklist: [
      'Реализован repo tool/MCP-сервер/скрипт для поиска контекста, проверок или стандартизованного изменения проекта',
      'Есть allowlist операций и permission model',
      'Есть тесты и audit log',
      'Инструмент используется ≥1 месяца минимум одним рабочим проектом',
      'За период нет high-severity инцидентов',
    ],
    dataSources: ['Репозиторий инструмента', 'permission model', 'тесты', 'audit log', 'история использования в рабочем проекте'],
    questionsForApprover: [
      'Какие операции нужны в allowlist?',
      'Где фиксировать использование инструмента и отсутствие инцидентов?',
    ],
    candidateTaskSignals: ['MCP', 'tool', 'harness tool', 'allowlist', 'audit log', 'script', 'automation'],
    notCounted: ['pet-проект', 'инструмент без тестов/allowlist/audit log', 'использование менее месяца или только вне рабочего проекта'],
  },
  8333: {
    criterionType: ['метрика', 'артефакт'],
    threshold: 'strict=true; 0 новых неразрешённых ошибок TypeScript; any допускается только с локальным обоснованием',
    period: 'отчётный период / проверка PR и CI (уточнить)',
    evidencePackage: ['tsconfig', 'CI: вывод по ошибкам TypeScript', 'Анализ PR'],
    taskChecklist: [
      'strict=true в tsconfig',
      'CI: 0 новых неразрешённых ошибок TypeScript',
      'Модель данных не заменена any/object; any только с локальным обоснованием',
      'В PR есть ссылка на проверку типов',
    ],
    dataSources: ['tsconfig в репозитории', 'CI', 'выборка PR'],
    questionsForApprover: [
      'Какой baseline по существующим ошибкам TS допустим на момент проверки?',
    ],
    candidateTaskSignals: ['strict', 'tsconfig', 'TypeScript', 'types', 'any', 'narrowing', 'union', 'type alias'],
    notCounted: ['pet-проект', 'PR с новыми неразрешёнными ошибками TS', 'any без локального обоснования'],
  },
  8330: {
    criterionType: ['метрика', 'артефакт'],
    threshold: 'В 100% нового кода отсутствуют var, неявные глобальные переменные и необоснованный legacy-синтаксис',
    period: 'отчётный период / выборка PR (уточнить)',
    evidencePackage: ['Статический анализ', 'Выборка PR из рабочих проектов'],
    taskChecklist: [
      'В новом коде отсутствует var',
      'Нет неявных глобальных переменных',
      'Нет необоснованного legacy-синтаксиса и полифилов',
      'Используются современные возможности JS/Web API: модули, деструктуризация, optional chaining, nullish coalescing, итераторы и т.д.',
    ],
    dataSources: ['Статический анализ/линтер', 'выборка PR из рабочих проектов'],
    questionsForApprover: [
      'Нужна ли выборка PR за период или достаточно представительного PR?',
    ],
    candidateTaskSignals: ['modern JS', 'var', 'let/const', 'optional chaining', 'nullish coalescing', 'modules', 'static analysis'],
    notCounted: ['pet-проект', 'legacy-код без изменений', 'необоснованные полифилы'],
  },
  8328: {
    criterionType: ['метрика', 'артефакт', 'наблюдение'],
    threshold: '≥3 подтверждённых диагностик за период; причина релевантного дефекта зафиксирована до исправления',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: [
      'Ссылки на задачи/дефекты',
      'PR',
      'Данные DevTools (Elements/Console/Sources/Network/Application), подтверждающие причину',
    ],
    taskChecklist: [
      '≥3 диагностики за период',
      'Для каждой релевантной задачи причина зафиксирована до исправления',
      'Есть подтверждение данными DevTools: скриншот/лог/описание',
      'Есть ссылки на задачу/дефект и PR',
    ],
    dataSources: ['Azure Boards дефекты/задачи', 'Git PR', 'DevTools: скриншоты, логи, описание причины'],
    questionsForApprover: [
      'Какой период для подсчёта 3 диагностик?',
      'В каком виде прикладывать подтверждение данных DevTools?',
    ],
    candidateTaskSignals: ['DevTools', 'Network', 'Console', 'Sources', 'diagnostics', 'debug', 'DOM', 'storage', 'runtime error'],
    notCounted: ['pet-проект', 'диагностика без ссылки на задачу/PR', 'причина не зафиксирована до исправления'],
  },
  8371: {
    criterionType: ['метрика', 'артефакт'],
    threshold: '100% PR проходят quality gates; 0 глобальных отключений правил без ADR',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: ['CI-конфиг/пайплайн', 'Выборка PR', 'ADR при отключении правил'],
    taskChecklist: [
      'ESLint, TypeScript, formatter и project-specific rules настроены и входят в quality gates',
      '100% PR проходят quality gates',
      '0 глобальных отключений правил без ADR',
      'Локальные отключения обоснованы в PR',
    ],
    dataSources: ['CI-конфигурация', 'выборка PR', 'ADR'],
    questionsForApprover: [
      'Какие проверки обязательны в quality gates проекта?',
      'Допускаются ли локальные eslint-disable и в каком формате?',
    ],
    candidateTaskSignals: ['ESLint', 'lint', 'formatter', 'CI', 'quality gates', 'rules'],
    notCounted: ['pet-проект', 'глобальное отключение правил без ADR', 'PR в обход quality gates'],
  },
  8326: {
    criterionType: ['метрика', 'процесс', 'артефакт'],
    threshold: '≥90% проверенных PR соответствуют регламенту; отсутствуют утечки секретов',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: ['История Git', 'PR минимум по 3 завершённым задачам'],
    taskChecklist: [
      'Клонирование, ветки по стандарту, атомарные коммиты',
      'PR обновляются и содержат только нужные изменения',
      'Есть история/PR минимум по 3 завершённым задачам',
      '≥90% проверенных PR соответствуют регламенту',
      'Нет секретов и посторонних изменений',
    ],
    dataSources: ['Git-история', 'PR в рабочем репозитории', 'secret scan'],
    questionsForApprover: [
      'Ссылка на регламент ветвления и коммитов',
      'Как проверяется выборка 90% PR?',
    ],
    candidateTaskSignals: ['git', 'branch', 'commit', 'PR', 'secrets', 'merge', 'rebase'],
    notCounted: ['pet-проект', 'PR с секретами/посторонними изменениями', 'задачи без commit/PR'],
  },
  8338: {
    criterionType: ['метрика', 'артефакт', 'наблюдение'],
    threshold: '100% новых экранов не содержат некорректных интерактивных div/span; семантические замечания устранены до приёмки',
    period: 'отчётный период (уточнить у проверяющего)',
    evidencePackage: ['Анализ DOM', 'Ручная проверка завершённых пользовательских сценариев', 'Скриншоты/ссылки на PR'],
    taskChecklist: [
      'Используются landmarks и корректная иерархия заголовков',
      'Кнопки, ссылки, таблицы, списки, dialog и popover используются по назначению',
      'Нет некорректных интерактивных div/span',
      'Семантические замечания устранены до приёмки',
      'Есть результат анализа DOM и ручной проверки сценариев',
    ],
    dataSources: ['Анализ DOM', 'PR/скриншоты', 'ручная проверка сценариев'],
    questionsForApprover: [
      'Какие экраны считаются «новыми» в отчётном периоде?',
      'Чем фиксировать ручную проверку: чек-лист в PR или задаче?',
    ],
    candidateTaskSignals: ['semantics', 'DOM', 'landmarks', 'heading', 'a11y', 'div/span', 'accessibility'],
    notCounted: ['pet-проект', 'экран с интерактивными div/span', 'замечания не устранены до приёмки'],
  },
  8349: {
    criterionType: ['метрика', 'артефакт'],
    threshold: '100% нового React-кода — функциональные компоненты; отсутствуют необоснованные монолитные компоненты',
    period: 'отчётный период / анализ PR (уточнить)',
    evidencePackage: ['Анализ минимум 3 PR рабочих проектов'],
    taskChecklist: [
      'Весь новый React-код — функциональные компоненты',
      'Компоненты небольшие, представление и логика разделены',
      'Props и composition используются вместо скрытой связанности',
      'Есть анализ минимум 3 PR',
      'Нет необоснованных монолитных компонентов',
    ],
    dataSources: ['Выборка PR рабочих проектов', 'описание/скриншоты компонентов'],
    questionsForApprover: [
      'Какой порог размера/сложности считается «монолитным компонентом»?',
    ],
    candidateTaskSignals: ['React', 'functional component', 'JSX', 'props', 'composition', 'hooks'],
    notCounted: ['pet-проект', 'классовые компоненты в новом коде', 'монолитные компоненты без обоснования'],
  },
};

const approver = 'ТОКАРЕНКО ПАВЕЛ ВЛАДИМИРОВИЧ';

const competencies = ids.map((id, idx) => {
  const s = spec.find((x) => x.id === id);
  if (!s) throw new Error('Not found spec ' + id);
  const e = empById.get(id);
  let status = { code: 'not_started', label: 'Не начато' };
  if (e) {
    if (e.is_confirmed) {
      status = {
        code: 'confirmed',
        label: 'Защищено',
        knowledge: e.knowledge.knowledge_type,
        confirmedAt: e.confirmed_at,
        approvers: (e.persons_approved || []).map((p) => p.person_name),
      };
    } else {
      status = {
        code: 'studying',
        label: 'На изучении',
        knowledge: e.knowledge.knowledge_type,
        addedAt: e.created_at,
        approver: (e.approving_users || []).map((u) => u.name).join(', ') || approver,
      };
    }
  }
  const d = derived[id];
  if (!d) throw new Error('No derived ' + id);
  const levels = levelOrder
    .map((ln) => {
      const l = s.levels.find((x) => (x.level_name || x.level) === ln);
      return l ? { level: ln, scores: l.scores } : null;
    })
    .filter(Boolean);
  return {
    order: idx + 1,
    id,
    name: s.competence_name,
    category: s.cluster_type.cluster_type,
    cluster: s.cluster.cluster_name,
    minLevel: levels[0].level,
    minLevelScores: levels[0].scores,
    levels,
    approver,
    priorityGroup: id >= 8373 && id <= 8408 ? 'AI Engineering (тимлид: закрывать первыми)' : 'Гейт Trainee (быстрые победы)',
    status,
    source: {
      description: s.description,
      controlEvaluationTools: s.check,
      usefulResources: s.artifacts,
      indicator: s.indicator,
    },
    criteria: d,
  };
});

const seed = {
  schemaVersion: '1.0.0',
  generatedAt: '2026-12-16',
  purpose: 'Каталог критериев для личного помощника по сопоставлению рабочих задач с компетенциями матрицы PRG.FRNT. Не является системой автоподтверждения компетенций.',
  sources: {
    apiBase: 'https://skill-matrix.apps.ocpp.sib.evraz.com',
    specialization: 'PRG.FRNT',
    specId: 28,
    matrixRelease,
    reportFile: 'Competency_matrix_report.xlsx (Оценка сотрудников - дек 2026, столбец AA)',
    profileId: 580,
    profileName: 'СМОЛИН ВИКТОР АЛЕКСАНДРОВИЧ',
  },
  rules: {
    workProjectsOnly: true,
    petProjectsAllowed: false,
    autoConfirmAllowed: false,
    manualApprovalRequired: true,
    approver,
    note: 'Защита компетенций принимается только на рабочих проектах; pet-проекты не засчитываются. Приложение — рекомендательный помощник: финальное подтверждение делает проверяющий.',
  },
  goal: {
    targetLevel: 'Middle+',
    mainScoreThreshold: 128,
    additionalScoreThreshold: 42,
    efficiencyScoreThreshold: 15,
    currentApprovedLevel: 'Middle',
    currentEarnedLevel: 'НЕ ОПРЕДЕЛЕН',
    currentMainScores: 0,
    currentAdditionalScores: 7,
    currentEfficiencyConfirmedIds: [538, 539, 544, 547],
  },
  appContract: {
    matchInput: {
      required: ['taskId', 'project', 'projectType', 'title', 'description', 'url', 'artifacts'],
      projectTypeValues: ['work', 'pet', 'unknown'],
      rule: 'Если projectType != work — матчинг не выполняется.',
    },
    matchOutputItem: {
      competenceId: 'number (только из competencies[].id)',
      confidence: 'number 0..100',
      matchedCriteria: 'string[] — что из критерия уже есть в задаче',
      missingEvidence: 'string[] — чего не хватает по чек-листу/пакету доказательств',
      evidenceQuotes: 'string[] — цитаты/ссылки из задачи, PR, CI, логов',
      recommendedArtifacts: 'string[] — что приложить',
      status: 'suggested | needs_evidence | ready_for_review',
    },
    hardRules: [
      'Не предлагать competenceId вне competencies[].id',
      'Не предлагать pet-проекты',
      'Не выставлять статус confirmed автоматически',
      'Для каждого кандидата указывать missingEvidence или подтверждённые ссылки на артефакты',
    ],
  },
  counts: {
    total: competencies.length,
    ai: competencies.filter((c) => c.priorityGroup.startsWith('AI')).length,
    traineeGate: competencies.filter((c) => c.priorityGroup.startsWith('Гейт Trainee')).length,
  },
  competencies,
};

fs.writeFileSync(outJson, JSON.stringify(seed, null, 2), 'utf8');

const md = [];
const p = (s = '') => md.push(s);

p('# Каталог критериев: 18 приоритетных компетенций (AI Engineering + гейт Trainee)');
p();
p('> Цель: **заработать Middle+**. Приоритет по установке тимлида: сначала AI-компетенции (11 шт., 32 балла «Основных»), затем быстрый гейт Trainee (7 компетенций, 7 баллов).');
p('>');
p('> **Правило фиксации:** защита принимается только на рабочих проектах; pet-проекты не засчитываются. Автоподтверждения нет: приложение только предлагает кандидатов и пробелы, финально подтверждает проверяющий (**ТОКАРЕНКО ПАВЕЛ ВЛАДИМИРОВИЧ**).');
p();
p('## Как устроен каталог');
p();
p('- `source` — точные формулировки из матрицы: `Описание`, `Контрольно-оценочные средства`, `Полезные ресурсы`, `Индикатор` (как в карточке интерфейса).');
p('- `criteria` — развёрнутая рабочая карточка для сопоставления с задачами: тип критерия, порог/метрика, период, пакет доказательств, чек-лист задачи, источники данных, вопросы проверяющему, сигналы задачи для матчинга, что не засчитывается.');
p('- `status` — текущий статус у Смолина по данным приложения на 16.12.2026.');
p('- Машиночитаемая версия: `criteria.seed.json` (schemaVersion 1.0.0).');
p();
p('## Сводка');
p();
p('| # | id | Компетенция | Кластер | Уровень (балл) | Статус | Тип критерия |');
p('| ---: | ---: | --- | --- | --- | --- | --- |');
for (const c of competencies) {
  const st = c.status.code === 'studying' ? `📚 На изучении (${c.status.knowledge})` : c.status.code === 'confirmed' ? '✅ Защищено' : '— Не начато';
  p(`| ${c.order} | ${c.id} | ${c.name} | ${c.cluster} | ${c.minLevel} (${c.minLevelScores}) | ${st} | ${c.criteria.criterionType.join(', ')} |`);
}
p();
p('## Карточки критериев');
p();
for (const c of competencies) {
  p(`### ${c.order}. ${c.id} — ${c.name}`);
  p();
  p(`- **Группа приоритета:** ${c.priorityGroup}`);
  p(`- **Категория / кластер:** ${c.category} / ${c.cluster}`);
  p(`- **Уровни и баллы:** ${c.levels.map((l) => `${l.level} ${l.scores}`).join(', ')}`);
  if (c.status.code === 'studying') {
    p(`- **Статус:** 📚 На изучении; уровень знания: «${c.status.knowledge}»; добавлено 16.12.2026; кому сдать: ${c.status.approver}`);
  } else if (c.status.code === 'confirmed') {
    p(`- **Статус:** ✅ Защищено; знание: «${c.status.knowledge}»; подтверждено: ${c.status.confirmedAt}`);
  } else {
    p('- **Статус:** — Не начато');
  }
  p();
  p('**Формулировки матрицы (источник):**');
  p();
  p(`- **Описание:** ${c.source.description}`);
  p(`- **Контрольно-оценочные средства:** ${c.source.controlEvaluationTools}`);
  p(`- **Полезные ресурсы:** ${c.source.usefulResources || '-'}`);
  p(`- **Индикатор:** ${c.source.indicator}`);
  p();
  p('**Рабочая карточка критерия:**');
  p();
  p(`- **Тип критерия:** ${c.criteria.criterionType.join(', ')}`);
  p(`- **Порог / метрика:** ${c.criteria.threshold}`);
  p(`- **Период подсчёта:** ${c.criteria.period}`);
  p('- **Пакет доказательств:**');
  for (const x of c.criteria.evidencePackage) p(`  - ${x}`);
  p('- **Чек-лист рабочей задачи:**');
  for (const x of c.criteria.taskChecklist) p(`  - [ ] ${x}`);
  p('- **Где брать данные / ссылки:**');
  for (const x of c.criteria.dataSources) p(`  - ${x}`);
  p('- **Вопросы проверяющему:**');
  for (const x of c.criteria.questionsForApprover) p(`  - ${x}`);
  p(`- **Сигналы для матчинга задачи:** ${c.criteria.candidateTaskSignals.join(', ')}`);
  p(`- **Что не засчитывается:** ${c.criteria.notCounted.join('; ')}`);
  p();
}
p('## Открытые вопросы к проверяющему (сводно)');
p();
const allQ = [];
for (const c of competencies) for (const q of c.criteria.questionsForApprover) allQ.push(`${c.id}: ${q}`);
for (const q of allQ) p(`- ${q}`);
p();
p('## Следующий шаг для приложения');
p();
p('1. Загрузить `criteria.seed.json` как единственный справочник допустимых `competenceId` и критериев.');
p('2. На вход матчера подавать рабочие задачи с `projectType=work` и ссылками на артефакты; pet/unknown отсекать.');
p('3. Ответ LLM валидировать по `appContract.hardRules`: только id из seed, обязательные `missingEvidence`/`evidenceQuotes`, без авто-подтверждения.');
p('4. Первый прогон — на 10–20 реальных рабочих задачах; вручную оценить точность и после этого расширять каталог (следующие 69 компетенций до Middle+).');

fs.writeFileSync(outMd, md.join('\n'), 'utf8');
console.log('Wrote JSON', outJson, 'competencies', competencies.length);
console.log('Wrote MD', outMd, 'lines', md.length);
