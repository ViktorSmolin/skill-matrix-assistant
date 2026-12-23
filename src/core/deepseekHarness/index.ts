import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MATERIALS_SKILL_PATH = path.join(PROJECT_ROOT, 'skills', 'learning-materials', 'SKILL.md');

/** Найденный агентом учебный материал. */
export interface LearningMaterial {
  title: string;
  url: string;
  source: string;
  snippet: string;
  reason: string;
}

export interface MaterialSearchInput {
  competenceId: number;
  name: string;
  category: string;
  cluster: string;
  description: string | null;
  controlEvaluationTools: string | null;
  indicator: string | null;
  requirements: {
    threshold: string;
    evidencePackage: string[];
    taskChecklist: string[];
  } | null;
}

export interface MaterialSearchResult {
  materials: LearningMaterial[];
  sessionId: string | null;
}

export type DeepSeekHarnessErrorCode =
  | 'HARNESS_UNAVAILABLE'
  | 'HARNESS_ERROR'
  | 'HARNESS_TIMEOUT'
  | 'INVALID_RESPONSE'
  | 'EMPTY_DESCRIPTION';

export class DeepSeekHarnessError extends Error {
  readonly code: DeepSeekHarnessErrorCode;
  readonly httpStatus: number;

  constructor(message: string, code: DeepSeekHarnessErrorCode = 'HARNESS_ERROR', httpStatus = 503) {
    super(message);
    this.name = 'DeepSeekHarnessError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface HarnessTaskResult {
  text: string;
  sessionId: string | null;
}

export type HarnessRunner = (task: string) => Promise<HarnessTaskResult>;

export interface DeepSeekHarnessService {
  searchMaterials(input: MaterialSearchInput): Promise<MaterialSearchResult>;
}

export interface DeepSeekHarnessOptions {
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  profile?: string;
  runner?: HarnessRunner;
  logDir?: string;
  cwd?: string;
}

const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;
const MAX_MATERIALS = 3;

/** Читает скил приложения «Материалы для изучения» без YAML-frontmatter. */
export function loadLearningMaterialsSkill(): string {
  if (!fs.existsSync(MATERIALS_SKILL_PATH)) {
    throw new DeepSeekHarnessError(
      `Не найден скил приложения: ${path.relative(PROJECT_ROOT, MATERIALS_SKILL_PATH)}.`,
      'HARNESS_ERROR',
      500,
    );
  }
  const raw = fs.readFileSync(MATERIALS_SKILL_PATH, 'utf8').replace(/^\uFEFF/, '');
  return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
}

/** Собирает запрос к DeepSeek Harness по скилу приложения и карточке компетенции. */
export function buildMaterialPrompt(input: MaterialSearchInput): string {
  const competence = {
    id: input.competenceId,
    name: input.name,
    category: input.category,
    cluster: input.cluster,
    description: input.description,
    controlEvaluationTools: input.controlEvaluationTools,
    indicator: input.indicator,
    requirements: input.requirements,
  };

  return [
    loadLearningMaterialsSkill(),
    '',
    '## Карточка компетенции',
    JSON.stringify(competence, null, 2),
  ].join('\n');
}

interface ParsedDshEvents {
  sessionId: string | null;
  text: string;
  error: { code?: string; message: string } | null;
}

/** Разбирает NDJSON-события `dsh --profile headless --json`. */
export function parseDshEvents(stdout: string): ParsedDshEvents {
  let sessionId: string | null = null;
  let text = '';
  let error: ParsedDshEvents['error'] = null;

  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('{')) continue;
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }
    if (event.type === 'session' && typeof event.sessionId === 'string') {
      sessionId = event.sessionId;
    }
    if (event.type !== 'final') continue;

    if (typeof event.sessionId === 'string') sessionId = event.sessionId;
    if (typeof event.text === 'string') text = event.text;
    const reason = event.reason;
    if (reason && typeof reason === 'object') {
      const r = reason as { kind?: string; error?: { code?: string; message?: string } };
      if (r.kind === 'error') {
        error = {
          code: r.error?.code,
          message: r.error?.message || 'DeepSeek Harness завершилась с ошибкой',
        };
      }
    }
  }

  return { sessionId, text, error };
}

function extractJsonPayload(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    const starts = [trimmed.indexOf('{'), trimmed.indexOf('[')].filter((index) => index >= 0);
    if (starts.length === 0) throw new Error('no json');
    const lastObject = trimmed.lastIndexOf('}');
    const lastArray = trimmed.lastIndexOf(']');
    const end = Math.max(lastObject, lastArray);
    const start = Math.min(...starts);
    if (end <= start) throw new Error('no json');
    return JSON.parse(trimmed.slice(start, end + 1));
  }
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Достаёт и валидирует материалы из JSON-ответа агента. */
export function extractMaterials(text: string): LearningMaterial[] {
  let payload: unknown;
  try {
    payload = extractJsonPayload(text);
  } catch {
    throw new DeepSeekHarnessError(
      'DeepSeek Harness вернула ответ не в формате JSON. Попробуйте ещё раз.',
      'INVALID_RESPONSE',
      502,
    );
  }

  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { materials?: unknown }).materials)
      ? (payload as { materials: unknown[] }).materials
      : null;
  if (!rawList) {
    throw new DeepSeekHarnessError(
      'В ответе DeepSeek Harness нет массива materials. Попробуйте ещё раз.',
      'INVALID_RESPONSE',
      502,
    );
  }

  const materials: LearningMaterial[] = [];
  const seen = new Set<string>();
  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const title = asString(item.title);
    const url = asString(item.url);
    if (!title || !isHttpUrl(url) || seen.has(url)) continue;
    seen.add(url);
    materials.push({
      title,
      url,
      source: asString(item.source) || new URL(url).hostname,
      snippet: asString(item.snippet),
      reason: asString(item.reason),
    });
    if (materials.length >= MAX_MATERIALS) break;
  }

  if (rawList.length > 0 && materials.length === 0) {
    throw new DeepSeekHarnessError(
      'DeepSeek Harness не вернула ни одной корректной http(s)-ссылки.',
      'INVALID_RESPONSE',
      502,
    );
  }
  return materials;
}

interface CommandSpec {
  command: string;
  baseArgs: string[];
  env: NodeJS.ProcessEnv;
}

function resolveDshCommand(env: NodeJS.ProcessEnv): CommandSpec {
  const configured = env.DSH_BIN?.trim();
  if (configured) {
    return { command: configured, baseArgs: [], env };
  }

  if (process.platform === 'win32' && env.LOCALAPPDATA) {
    const base = path.join(env.LOCALAPPDATA, 'Programs', 'DeepSeek Harness');
    const exe = path.join(base, 'DeepSeek Harness.exe');
    const cli = path.join(
      base,
      'resources',
      'app.asar',
      'dsh',
      'node_modules',
      '@deepseek-ai',
      'dsh-desktop-host',
      'lib',
      'cli.js',
    );
    if (fs.existsSync(exe)) {
      return {
        command: exe,
        baseArgs: ['--expose-internals', cli],
        env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
      };
    }
  }

  return { command: 'dsh', baseArgs: [], env };
}

function mapHarnessFailure(message: string, code?: string): DeepSeekHarnessError {
  if (code === 'MISSING_CREDENTIAL' || /MISSING_CREDENTIAL|no API key/i.test(message)) {
    return new DeepSeekHarnessError(
      'DeepSeek Harness недоступна: нет DEEPSEEK_API_KEY. Задайте ключ в окружении сервера или настройте DeepSeek Harness.',
      'HARNESS_UNAVAILABLE',
      503,
    );
  }
  return new DeepSeekHarnessError(`DeepSeek Harness: ${message}`, 'HARNESS_ERROR', 502);
}

/** Запускает `dsh --profile headless --json -` и возвращает финальный текст агента. */
export function runDshTask(
  task: string,
  options: {
    env?: NodeJS.ProcessEnv;
    timeoutMs?: number;
    profile?: string;
    cwd?: string;
  } = {},
): Promise<HarnessTaskResult> {
  const env = options.env ?? process.env;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const profile = options.profile ?? env.DSH_PROFILE?.trim() ?? 'headless';
  const cwd = options.cwd ?? os.tmpdir();
  const spec = resolveDshCommand(env);
  const args = [
    ...spec.baseArgs,
    '--profile',
    profile,
    '--permission-mode',
    'read-only',
    '--approval-policy',
    'never',
    '--json',
    '-',
  ];

  return new Promise((resolve, reject) => {
    let settled = false;
    const finishError = (error: DeepSeekHarnessError): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    };
    const finishOk = (result: HarnessTaskResult): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    let child;
    try {
      child = spawn(spec.command, args, {
        cwd,
        env: spec.env,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (error) {
      reject(
        new DeepSeekHarnessError(
          `DeepSeek Harness не найдена: ${error instanceof Error ? error.message : String(error)}`,
          'HARNESS_UNAVAILABLE',
          503,
        ),
      );
      return;
    }

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      finishError(
        new DeepSeekHarnessError(
          'DeepSeek Harness не ответила вовремя. Попробуйте ещё раз.',
          'HARNESS_TIMEOUT',
          504,
        ),
      );
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
      if (Buffer.byteLength(stdout, 'utf8') > MAX_OUTPUT_BYTES) {
        child.kill();
        finishError(
          new DeepSeekHarnessError(
            'DeepSeek Harness вернула слишком большой ответ.',
            'INVALID_RESPONSE',
            502,
          ),
        );
      }
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (error) => {
      finishError(
        new DeepSeekHarnessError(
          `Не удалось запустить DeepSeek Harness: ${error.message}`,
          'HARNESS_UNAVAILABLE',
          503,
        ),
      );
    });
    child.on('close', (exitCode) => {
      const parsed = parseDshEvents(stdout);
      if (parsed.error) {
        finishError(mapHarnessFailure(parsed.error.message, parsed.error.code));
        return;
      }
      if (exitCode !== 0) {
        const message = stderr.trim() || stdout.trim() || `код выхода ${exitCode}`;
        finishError(mapHarnessFailure(message));
        return;
      }
      if (!parsed.text.trim()) {
        finishError(
          new DeepSeekHarnessError(
            'DeepSeek Harness вернула пустой ответ.',
            'INVALID_RESPONSE',
            502,
          ),
        );
        return;
      }
      finishOk({ text: parsed.text, sessionId: parsed.sessionId });
    });

    child.stdin.on('error', () => {
      // Процесс мог завершиться до записи stdin; ошибку отдаст close/error.
    });
    child.stdin.end(task);
  });
}

export function writeHarnessLog(
  logDir: string | undefined,
  entry: {
    ok: boolean;
    competenceId: number;
    inputHash: string;
    durationMs: number;
    sessionId: string | null;
    operation?: string;
    materials?: LearningMaterial[];
    errorCode?: string;
    errorMessage?: string;
  },
): void {
  if (!logDir) return;
  try {
    fs.mkdirSync(logDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = path.join(logDir, `harness-${stamp}-${Math.random().toString(36).slice(2, 8)}.json`);
    fs.writeFileSync(
      file,
      `${JSON.stringify({ timestamp: new Date().toISOString(), provider: 'deepseek_harness', ...entry }, null, 2)}\n`,
      'utf8',
    );
  } catch {
    // Лог не должен ломать поиск материалов.
  }
}

/** Создаёт сервис поиска материалов через DeepSeek Harness. */
export function createDeepSeekHarnessService(
  options: DeepSeekHarnessOptions = {},
): DeepSeekHarnessService {
  const env = options.env ?? process.env;
  const runner =
    options.runner ??
    ((task: string) =>
      runDshTask(task, {
        env,
        timeoutMs: options.timeoutMs,
        profile: options.profile,
        cwd: options.cwd,
      }));

  return {
    async searchMaterials(input: MaterialSearchInput): Promise<MaterialSearchResult> {
      const prompt = buildMaterialPrompt(input);
      const inputHash = crypto.createHash('sha256').update(prompt).digest('hex');
      const started = Date.now();
      try {
        const output = await runner(prompt);
        const materials = extractMaterials(output.text);
        writeHarnessLog(options.logDir, {
          ok: true,
          operation: 'materials-search',
          competenceId: input.competenceId,
          inputHash,
          durationMs: Date.now() - started,
          sessionId: output.sessionId,
          materials,
        });
        return { materials, sessionId: output.sessionId };
      } catch (error) {
        const normalized =
          error instanceof DeepSeekHarnessError
            ? error
            : new DeepSeekHarnessError(
                `DeepSeek Harness: ${error instanceof Error ? error.message : String(error)}`,
              );
        writeHarnessLog(options.logDir, {
          ok: false,
          operation: 'materials-search',
          competenceId: input.competenceId,
          inputHash,
          durationMs: Date.now() - started,
          sessionId: null,
          errorCode: normalized.code,
          errorMessage: normalized.message,
        });
        throw normalized;
      }
    },
  };
}
