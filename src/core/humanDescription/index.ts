import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DeepSeekHarnessError,
  runDshTask,
  writeHarnessLog,
  type HarnessTaskResult,
} from '../deepseekHarness/index.js';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DEFAULT_SKILL_PATH = path.join(PROJECT_ROOT, 'skills', 'human-description', 'SKILL.md');
const DEFAULT_CACHE_NAME = 'human-descriptions.json';
const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_DESCRIPTION_LENGTH = 4000;

export interface HumanDescriptionInput {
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

export interface HumanDescriptionResult {
  humanDescription: string;
  cached: boolean;
  generatedAt: string;
}

export type HumanDescriptionRunner = (task: string) => Promise<HarnessTaskResult>;

export interface HumanDescriptionService {
  humanize(input: HumanDescriptionInput): Promise<HumanDescriptionResult>;
}

export interface HumanDescriptionOptions {
  dataDir?: string;
  cachePath?: string;
  logDir?: string;
  skillPath?: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  runner?: HumanDescriptionRunner;
  now?: () => Date;
}

interface CacheEntry {
  inputHash: string;
  humanDescription: string;
  generatedAt: string;
}

type CacheFile = Record<string, CacheEntry>;

/** Читает app-скил «Описание» без YAML-frontmatter. */
export function loadHumanDescriptionSkill(skillPath = DEFAULT_SKILL_PATH): string {
  if (!fs.existsSync(skillPath)) {
    throw new DeepSeekHarnessError(
      `Не найден скил приложения: ${path.relative(PROJECT_ROOT, skillPath)}.`,
      'HARNESS_ERROR',
      500,
    );
  }
  const raw = fs.readFileSync(skillPath, 'utf8').replace(/^\uFEFF/, '');
  return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
}

/** Собирает промпт для DSH: app-скил + карточка компетенции. */
export function buildHumanDescriptionPrompt(
  input: HumanDescriptionInput,
  skillPath = DEFAULT_SKILL_PATH,
): string {
  return [loadHumanDescriptionSkill(skillPath), '', '## Карточка компетенции', JSON.stringify(input, null, 2)].join(
    '\n',
  );
}

function extractHumanDescription(text: string): string {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  let payload: unknown;
  try {
    payload = JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start < 0 || end <= start) {
      throw new DeepSeekHarnessError(
        'DeepSeek Harness вернула описание не в формате JSON. Попробуйте ещё раз.',
        'INVALID_RESPONSE',
        502,
      );
    }
    try {
      payload = JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      throw new DeepSeekHarnessError(
        'DeepSeek Harness вернула описание не в формате JSON. Попробуйте ещё раз.',
        'INVALID_RESPONSE',
        502,
      );
    }
  }
  const raw = payload && typeof payload === 'object' ? (payload as { humanDescription?: unknown }).humanDescription : null;
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new DeepSeekHarnessError(
      'В ответе DeepSeek Harness нет поля humanDescription. Попробуйте ещё раз.',
      'INVALID_RESPONSE',
      502,
    );
  }
  const value = raw.trim();
  if (value.length > MAX_DESCRIPTION_LENGTH) {
    throw new DeepSeekHarnessError(
      'DeepSeek Harness вернула слишком длинное описание.',
      'INVALID_RESPONSE',
      502,
    );
  }
  return value;
}

function readCache(cachePath: string): CacheFile {
  if (!fs.existsSync(cachePath)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: CacheFile = {};
    for (const [key, raw] of Object.entries(parsed as Record<string, unknown>)) {
      if (!raw || typeof raw !== 'object') continue;
      const entry = raw as Partial<CacheEntry>;
      if (
        typeof entry.inputHash === 'string' &&
        typeof entry.humanDescription === 'string' &&
        typeof entry.generatedAt === 'string'
      ) {
        result[key] = {
          inputHash: entry.inputHash,
          humanDescription: entry.humanDescription,
          generatedAt: entry.generatedAt,
        };
      }
    }
    return result;
  } catch {
    // Повреждённый кэш игнорируем и перезапишем успешным ответом.
    return {};
  }
}

function writeCacheAtomic(cachePath: string, data: CacheFile): void {
  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    const tempPath = `${cachePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    fs.renameSync(tempPath, cachePath);
  } catch {
    // Ошибка записи кэша не должна ломать ответ пользователю.
  }
}

function hashInput(skill: string, input: HumanDescriptionInput): string {
  return crypto.createHash('sha256').update(`${skill}\n${JSON.stringify(input)}`).digest('hex');
}

/** Создаёт сервис переработки описания через DeepSeek Harness с рантайм-кэшем. */
export function createHumanDescriptionService(
  options: HumanDescriptionOptions = {},
): HumanDescriptionService {
  const env = options.env ?? process.env;
  const dataDir = options.dataDir ?? env.APP_DATA_DIR?.trim() ?? PROJECT_ROOT;
  const cachePath = options.cachePath ?? path.join(dataDir, DEFAULT_CACHE_NAME);
  const now = options.now ?? (() => new Date());
  const runner =
    options.runner ??
    ((task: string) =>
      runDshTask(task, {
        env,
        timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      }));

  return {
    async humanize(input: HumanDescriptionInput): Promise<HumanDescriptionResult> {
      const description = input.description?.trim();
      if (!description) {
        throw new DeepSeekHarnessError(
          'У компетенции нет описания для переработки.',
          'EMPTY_DESCRIPTION',
          400,
        );
      }

      const skill = loadHumanDescriptionSkill(options.skillPath);
      const prompt = [
        skill,
        '',
        '## Карточка компетенции',
        JSON.stringify({ ...input, description }, null, 2),
      ].join('\n');
      const inputHash = hashInput(skill, input);

      const cached = readCache(cachePath)[String(input.competenceId)];
      if (cached && cached.inputHash === inputHash) {
        return {
          humanDescription: cached.humanDescription,
          cached: true,
          generatedAt: cached.generatedAt,
        };
      }

      const started = Date.now();
      try {
        const output = await runner(prompt);
        const humanDescription = extractHumanDescription(output.text);
        const generatedAt = now().toISOString();
        const cache = readCache(cachePath);
        cache[String(input.competenceId)] = { inputHash, humanDescription, generatedAt };
        writeCacheAtomic(cachePath, cache);
        writeHarnessLog(options.logDir, {
          ok: true,
          operation: 'human-description',
          competenceId: input.competenceId,
          inputHash,
          durationMs: Date.now() - started,
          sessionId: output.sessionId,
        });
        return { humanDescription, cached: false, generatedAt };
      } catch (error) {
        const normalized =
          error instanceof DeepSeekHarnessError
            ? error
            : new DeepSeekHarnessError(
                `DeepSeek Harness: ${error instanceof Error ? error.message : String(error)}`,
              );
        writeHarnessLog(options.logDir, {
          ok: false,
          operation: 'human-description',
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
