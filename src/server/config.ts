import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveCriteriaPath } from '../core/criteria/index.js';
import { resolveResourcesPath } from '../core/learning/index.js';
import { resolveMatrixPath } from '../core/matrix/index.js';
import { resolveDataDir } from '../core/profile/index.js';
import { DEFAULT_SKILL_MATRIX_API_URL } from '../core/skillMatrix/index.js';

const PROJECT_ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_PORT = 3000;
const DEFAULT_LOG_LEVEL = 'info';
const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

/** Допустимые уровни логирования Fastify для LOG_LEVEL. */
export type LogLevel = (typeof LOG_LEVELS)[number];

/** Настройки HTTP-сервера и пути к данным, собранные из переменных окружения. */
export interface ServerConfig {
  host: string;
  port: number;
  logLevel: LogLevel;
  dataDir: string;
  matrixPath: string;
  criteriaPath: string;
  resourcesPath: string;
  skillMatrixApiUrl: string;
  now?: string;
}

function readEnv(env: NodeJS.ProcessEnv, key: string): string | undefined {
  const value = env[key]?.trim();
  return value ? value : undefined;
}

/** Загружает и валидирует конфигурацию сервера; переданный env не смешивается с process.env. */
export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const host = readEnv(env, 'HOST') ?? DEFAULT_HOST;

  const rawPort = readEnv(env, 'PORT');
  let port = DEFAULT_PORT;
  if (rawPort !== undefined) {
    if (!/^\d+$/.test(rawPort)) {
      throw new Error(`Некорректный PORT: ${rawPort}. Ожидается целое число 1..65535`);
    }
    port = Number(rawPort);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`Некорректный PORT: ${rawPort}. Ожидается целое число 1..65535`);
    }
  }

  const rawLogLevel = readEnv(env, 'LOG_LEVEL');
  let logLevel: LogLevel = DEFAULT_LOG_LEVEL;
  if (rawLogLevel !== undefined) {
    if (!(LOG_LEVELS as readonly string[]).includes(rawLogLevel)) {
      throw new Error(`Некорректный LOG_LEVEL: ${rawLogLevel}. Допустимо: ${LOG_LEVELS.join(', ')}`);
    }
    logLevel = rawLogLevel as LogLevel;
  }

  const rawNow = readEnv(env, 'APP_NOW');
  let now: string | undefined;
  if (rawNow !== undefined) {
    const parsed = Date.parse(rawNow);
    if (Number.isNaN(parsed)) {
      throw new Error(`Некорректный APP_NOW: ${rawNow}`);
    }
    now = new Date(parsed).toISOString();
  }

  return {
    host,
    port,
    logLevel,
    dataDir: resolveDataDir(readEnv(env, 'APP_DATA_DIR') ?? PROJECT_ROOT),
    matrixPath: resolveMatrixPath(readEnv(env, 'APP_MATRIX_PATH') ?? path.join(PROJECT_ROOT, 'matrix.seed.json')),
    criteriaPath: resolveCriteriaPath(
      readEnv(env, 'APP_CRITERIA_PATH') ?? path.join(PROJECT_ROOT, 'criteria.seed.json'),
    ),
    resourcesPath: resolveResourcesPath(
      readEnv(env, 'APP_RESOURCES_PATH') ?? path.join(PROJECT_ROOT, 'resources.seed.json'),
    ),
    skillMatrixApiUrl: readEnv(env, 'SKILL_MATRIX_API_URL') ?? DEFAULT_SKILL_MATRIX_API_URL,
    now,
  };
}
