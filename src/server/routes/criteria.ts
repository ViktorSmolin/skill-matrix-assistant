import type { FastifyInstance } from 'fastify';
import {
  getCriteriaCard,
  getCriteriaVersion,
  listCriteriaCards,
  loadCriteriaSeed,
  type CriteriaCard,
  type CriteriaSeed,
} from '../../core/criteria/index.js';
import type { ServerConfig } from '../config.js';
import { HttpError } from '../errors.js';

/** Проверяет и преобразует id компетенции из пути запроса. */
export function parseCompetenceId(raw: string): number {
  if (!/^\d+$/.test(raw)) {
    throw new HttpError(400, 'BAD_REQUEST', `Некорректный id компетенции: ${raw}`);
  }
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new HttpError(400, 'BAD_REQUEST', `Некорректный id компетенции: ${raw}`);
  }
  return id;
}

/** Загружает карточку критериев или отдаёт 404, если компетенции нет. */
export function loadCriteriaCardOrThrow(
  config: ServerConfig,
  id: number,
): { seed: CriteriaSeed; card: CriteriaCard } {
  const seed = loadCriteriaSeed(config.criteriaPath);
  const card = getCriteriaCard(seed, id);
  if (!card) throw new HttpError(404, 'NOT_FOUND', `Компетенция ${id} не найдена`);
  return { seed, card };
}

/** Регистрирует маршруты списка и карточки критериев. */
export function registerCriteriaRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.get('/api/criteria', async () => {
    const seed = loadCriteriaSeed(config.criteriaPath);
    return { criteriaVersion: getCriteriaVersion(seed), items: listCriteriaCards(seed) };
  });

  app.get('/api/criteria/:id', async (request) => {
    const { id: rawId } = request.params as { id: string };
    const id = parseCompetenceId(rawId);
    const { card } = loadCriteriaCardOrThrow(config, id);
    return card;
  });
}
