import type { FastifyInstance } from 'fastify';
import { buildCompetenceDetail } from '../../core/competenceDetail/index.js';
import { getCriteriaCard, loadCriteriaSeed } from '../../core/criteria/index.js';
import { loadResourcesSeed } from '../../core/learning/index.js';
import { loadMatrixSeed } from '../../core/matrix/index.js';
import type { ServerConfig } from '../config.js';
import { HttpError } from '../errors.js';
import { parseCompetenceId } from './criteria.js';

/** Регистрирует read-only маршрут агрегированной карточки компетенции. */
export function registerCompetenceDetailRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.get('/api/competences/:id', async (request) => {
    const { id: rawId } = request.params as { id: string };
    const id = parseCompetenceId(rawId);
    const matrix = loadMatrixSeed(config.matrixPath);
    const criteria = loadCriteriaSeed(config.criteriaPath);
    // Без карточки критериев StudyPlan не строится, поэтому ресурсы не читаем.
    const resources = getCriteriaCard(criteria, id)
      ? loadResourcesSeed(config.resourcesPath)
      : { schemaVersion: '1.0.0', resources: [] };
    const now = config.now ? new Date(config.now) : new Date();
    const detail = buildCompetenceDetail(id, matrix, criteria, resources, now);
    if (!detail) {
      throw new HttpError(404, 'NOT_FOUND', `Компетенция ${id} не найдена`);
    }
    return detail;
  });
}
