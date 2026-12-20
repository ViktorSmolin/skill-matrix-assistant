import type { FastifyInstance } from 'fastify';
import { getCriteriaVersion, loadCriteriaSeed } from '../../core/criteria/index.js';
import { loadMatrixSeed } from '../../core/matrix/index.js';
import { matchCompetence, matchTask } from '../../core/matching/index.js';
import { loadTasks } from '../../core/tasks/index.js';
import type { ServerConfig } from '../config.js';
import { HttpError } from '../errors.js';
import { loadCriteriaCardOrThrow, parseCompetenceId } from './criteria.js';
import { findWorkTask } from './tasks.js';

/** Регистрирует детерминированные матчи в сторону задачи и компетенции. */
export function registerMatchingRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.get('/api/tasks/:taskId/matches', async (request) => {
    const { taskId } = request.params as { taskId: string };
    const { tasks } = loadTasks(config.dataDir);
    const task = findWorkTask(tasks, taskId);
    if (!task) throw new HttpError(404, 'NOT_FOUND', `Рабочая задача ${taskId} не найдена`);
    const criteriaSeed = loadCriteriaSeed(config.criteriaPath);
    const matrix = loadMatrixSeed(config.matrixPath);
    return matchTask(task, criteriaSeed.competencies, getCriteriaVersion(criteriaSeed), matrix.version);
  });

  app.get('/api/competences/:id/matches', async (request) => {
    const { id: rawId } = request.params as { id: string };
    const id = parseCompetenceId(rawId);
    const { seed } = loadCriteriaCardOrThrow(config, id);
    const { tasks } = loadTasks(config.dataDir);
    const matrix = loadMatrixSeed(config.matrixPath);
    return matchCompetence(id, tasks, seed, matrix.version);
  });
}
