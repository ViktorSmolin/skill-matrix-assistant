import type { FastifyInstance } from 'fastify';
import { buildStudyPlan, loadResourcesSeed } from '../../core/learning/index.js';
import type { ServerConfig } from '../config.js';
import { loadCriteriaCardOrThrow, parseCompetenceId } from './criteria.js';

/** Регистрирует маршрут плана изучения компетенции. */
export function registerLearningRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.get('/api/competences/:id/study', async (request) => {
    const { id: rawId } = request.params as { id: string };
    const id = parseCompetenceId(rawId);
    const { seed } = loadCriteriaCardOrThrow(config, id);
    const resources = loadResourcesSeed(config.resourcesPath);
    const now = config.now ? new Date(config.now) : new Date();
    return buildStudyPlan(id, seed, resources, now);
  });
}
