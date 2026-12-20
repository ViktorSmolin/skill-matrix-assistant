import type { FastifyInstance } from 'fastify';
import { getCriteriaVersion } from '../../core/criteria/index.js';
import {
  buildEvidencePack,
  buildEvidencePlan,
  formatEvidencePackMarkdown,
} from '../../core/evidence/index.js';
import { loadMatrixSeed } from '../../core/matrix/index.js';
import { matchTaskCompetence } from '../../core/matching/index.js';
import { loadTasks } from '../../core/tasks/index.js';
import type { ServerConfig } from '../config.js';
import { HttpError } from '../errors.js';
import { loadCriteriaCardOrThrow, parseCompetenceId } from './criteria.js';
import { findWorkTask } from './tasks.js';

function resolveEvidenceContext(config: ServerConfig, taskId: string, rawCompetenceId: string) {
  const competenceId = parseCompetenceId(rawCompetenceId);
  const { seed, card } = loadCriteriaCardOrThrow(config, competenceId);
  const { tasks } = loadTasks(config.dataDir);
  const task = findWorkTask(tasks, taskId);
  if (!task) throw new HttpError(404, 'NOT_FOUND', `Рабочая задача ${taskId} не найдена`);
  const matrix = loadMatrixSeed(config.matrixPath);
  const suggestion = matchTaskCompetence(task, card, getCriteriaVersion(seed), matrix.version);
  if (suggestion.verdict === 'not_match') {
    throw new HttpError(
      404,
      'NOT_FOUND',
      `Совпадение задачи ${taskId} с компетенцией ${competenceId} не найдено`,
    );
  }
  return { card, task, suggestion };
}

/** Регистрирует маршруты плана и пакета доказательств без записи на диск. */
export function registerEvidenceRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.get('/api/tasks/:taskId/competences/:competenceId/plan', async (request) => {
    const { taskId, competenceId } = request.params as { taskId: string; competenceId: string };
    const { card, suggestion } = resolveEvidenceContext(config, taskId, competenceId);
    return buildEvidencePlan(suggestion, card);
  });

  app.get('/api/tasks/:taskId/competences/:competenceId/pack', async (request, reply) => {
    const { taskId, competenceId } = request.params as { taskId: string; competenceId: string };
    const rawFormat = (request.query as { format?: unknown }).format;
    const format = rawFormat === undefined ? 'json' : rawFormat;
    if (format !== 'json' && format !== 'markdown') {
      throw new HttpError(400, 'BAD_REQUEST', 'format должен быть json или markdown');
    }
    const { card, task, suggestion } = resolveEvidenceContext(config, taskId, competenceId);
    const pack = buildEvidencePack(suggestion, card, task);
    if (format === 'markdown') {
      reply.type('text/markdown; charset=utf-8');
      return `${formatEvidencePackMarkdown(pack)}\n`;
    }
    return pack;
  });
}
