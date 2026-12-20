import fs from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { loadCriteriaSeed } from '../../core/criteria/index.js';
import { loadResourcesSeed } from '../../core/learning/index.js';
import { loadMatrixSeed } from '../../core/matrix/index.js';
import { loadGoalSeed, loadProfileSeed } from '../../core/profile/index.js';
import { loadTasks } from '../../core/tasks/index.js';
import type { ServerConfig } from '../config.js';

export interface ReadinessResult {
  status: 'ready' | 'not_ready';
  checks: Record<string, 'ok' | 'error'>;
  failed?: string[];
}

/** Проверяет доступность данных и seed-файлов; возвращает имена упавших проверок. */
export function checkReadiness(config: ServerConfig): ReadinessResult {
  const checks: Record<string, 'ok' | 'error'> = {};
  const check = (name: string, fn: () => void): void => {
    try {
      fn();
      checks[name] = 'ok';
    } catch {
      checks[name] = 'error';
    }
  };

  check('dataDir', () => {
    const stat = fs.statSync(config.dataDir);
    if (!stat.isDirectory()) throw new Error('APP_DATA_DIR не является каталогом');
    fs.accessSync(config.dataDir, fs.constants.R_OK | fs.constants.W_OK);
  });
  check('matrix', () => {
    loadMatrixSeed(config.matrixPath);
  });
  check('criteria', () => {
    loadCriteriaSeed(config.criteriaPath);
  });
  check('resources', () => {
    loadResourcesSeed(config.resourcesPath);
  });
  check('profile', () => {
    loadProfileSeed(config.dataDir);
  });
  check('goal', () => {
    loadGoalSeed(config.dataDir);
  });
  check('tasks', () => {
    loadTasks(config.dataDir);
  });

  const failed = Object.entries(checks)
    .filter(([, status]) => status === 'error')
    .map(([name]) => name);

  if (failed.length > 0) return { status: 'not_ready', checks, failed };
  return { status: 'ready', checks };
}

/** Регистрирует liveness и readiness маршруты контейнера. */
export function registerHealthRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.get('/health', async () => ({ status: 'ok' }));

  app.get('/ready', async (_request, reply) => {
    const result = checkReadiness(config);
    reply.code(result.status === 'ready' ? 200 : 503);
    return result;
  });
}
