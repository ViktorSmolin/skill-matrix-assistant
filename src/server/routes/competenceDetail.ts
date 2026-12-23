import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildCompetenceDetail } from '../../core/competenceDetail/index.js';
import { getCriteriaCard, loadCriteriaSeed } from '../../core/criteria/index.js';
import {
  createDeepSeekHarnessService,
  DeepSeekHarnessError,
  type DeepSeekHarnessService,
  type MaterialSearchInput,
} from '../../core/deepseekHarness/index.js';
import {
  createHumanDescriptionService,
  type HumanDescriptionInput,
  type HumanDescriptionService,
} from '../../core/humanDescription/index.js';
import { loadMatrixSeed } from '../../core/matrix/index.js';
import type { ServerConfig } from '../config.js';
import { HttpError } from '../errors.js';
import { parseCompetenceId } from './criteria.js';

/** Регистрирует карточку компетенции и поиск материалов через DeepSeek Harness. */
export function registerCompetenceDetailRoutes(
  app: FastifyInstance,
  config: ServerConfig,
  materialSearchService?: DeepSeekHarnessService,
  humanDescriptionService?: HumanDescriptionService,
): void {
  const logDir = path.join(config.dataDir, 'harness-runs');
  const service = materialSearchService ?? createDeepSeekHarnessService({ logDir });
  const descriptionService =
    humanDescriptionService ??
    createHumanDescriptionService({ dataDir: config.dataDir, logDir });

  app.get('/api/competences', async () => {
    const matrix = loadMatrixSeed(config.matrixPath);
    const items = matrix.competencies
      .filter((item) => item.isActual !== false)
      .map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        cluster: item.cluster,
      }));
    return { items, total: items.length, version: matrix.version };
  });

  app.get('/api/competences/:id', async (request) => {
    const { id: rawId } = request.params as { id: string };
    const id = parseCompetenceId(rawId);
    const matrix = loadMatrixSeed(config.matrixPath);
    const criteria = loadCriteriaSeed(config.criteriaPath);
    const now = config.now ? new Date(config.now) : new Date();
    const detail = buildCompetenceDetail(id, matrix, criteria, now);
    if (!detail) {
      throw new HttpError(404, 'NOT_FOUND', `Компетенция ${id} не найдена`);
    }
    return detail;
  });

  app.post('/api/competences/:id/materials/search', async (request) => {
    const { id: rawId } = request.params as { id: string };
    const id = parseCompetenceId(rawId);
    const matrix = loadMatrixSeed(config.matrixPath);
    const competence = matrix.competencies.find((item) => item.id === id);
    if (!competence) {
      throw new HttpError(404, 'NOT_FOUND', `Компетенция ${id} не найдена`);
    }

    const criteria = loadCriteriaSeed(config.criteriaPath);
    const card = getCriteriaCard(criteria, id);
    const input: MaterialSearchInput = {
      competenceId: competence.id,
      name: competence.name,
      category: competence.category,
      cluster: competence.cluster,
      description: competence.description ?? null,
      controlEvaluationTools: competence.controlEvaluationTools ?? null,
      indicator: competence.indicator ?? null,
      requirements: card
        ? {
            threshold: card.criteria.threshold,
            evidencePackage: [...card.criteria.evidencePackage],
            taskChecklist: [...card.criteria.taskChecklist],
          }
        : null,
    };

    try {
      const result = await service.searchMaterials(input);
      return { materials: result.materials, sessionId: result.sessionId };
    } catch (error) {
      if (error instanceof DeepSeekHarnessError) {
        throw new HttpError(error.httpStatus, error.code, error.message);
      }
      request.log.warn(
        { errorName: error instanceof Error ? error.name : 'unknown' },
        'Не удалось получить материалы через DeepSeek Harness',
      );
      throw new HttpError(502, 'HARNESS_ERROR', 'Не удалось получить материалы от DeepSeek Harness.');
    }
  });

  app.post('/api/competences/:id/description/humanize', async (request) => {
    const { id: rawId } = request.params as { id: string };
    const id = parseCompetenceId(rawId);
    const matrix = loadMatrixSeed(config.matrixPath);
    const competence = matrix.competencies.find((item) => item.id === id);
    if (!competence) {
      throw new HttpError(404, 'NOT_FOUND', `Компетенция ${id} не найдена`);
    }
    const description = competence.description?.trim();
    if (!description) {
      throw new HttpError(400, 'BAD_REQUEST', 'У компетенции нет описания для переработки.');
    }

    const criteria = loadCriteriaSeed(config.criteriaPath);
    const card = getCriteriaCard(criteria, id);
    const input: HumanDescriptionInput = {
      competenceId: competence.id,
      name: competence.name,
      category: competence.category,
      cluster: competence.cluster,
      description,
      controlEvaluationTools: competence.controlEvaluationTools ?? null,
      indicator: competence.indicator ?? null,
      requirements: card
        ? {
            threshold: card.criteria.threshold,
            evidencePackage: [...card.criteria.evidencePackage],
            taskChecklist: [...card.criteria.taskChecklist],
          }
        : null,
    };

    try {
      return await descriptionService.humanize(input);
    } catch (error) {
      if (error instanceof DeepSeekHarnessError) {
        throw new HttpError(error.httpStatus, error.code, error.message);
      }
      request.log.warn(
        { errorName: error instanceof Error ? error.name : 'unknown' },
        'Не удалось переработать описание через DeepSeek Harness',
      );
      throw new HttpError(502, 'HARNESS_ERROR', 'Не удалось переработать описание.');
    }
  });
}
