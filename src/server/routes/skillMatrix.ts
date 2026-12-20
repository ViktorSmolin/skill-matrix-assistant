import type { FastifyInstance } from 'fastify';
import {
  SkillMatrixApiError,
  SkillMatrixAuthError,
  SkillMatrixMappingError,
  syncSkillMatrix,
} from '../../core/skillMatrix/index.js';
import type { ServerConfig } from '../config.js';
import { HttpError } from '../errors.js';

/** Регистрирует синхронизацию профиля и официального плана из матрицы компетенций. */
export function registerSkillMatrixRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.post('/api/skill-matrix/sync', async (request) => {
    const authorization = request.headers.authorization;
    const token =
      typeof authorization === 'string' && authorization.startsWith('Bearer ')
        ? authorization.slice('Bearer '.length).trim()
        : '';
    if (!token) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Требуется вход через Keycloak.');
    }

    try {
      return await syncSkillMatrix({
        token,
        apiBaseUrl: config.skillMatrixApiUrl,
        dataDir: config.dataDir,
        now: config.now ? new Date(config.now) : undefined,
      });
    } catch (error) {
      if (error instanceof SkillMatrixAuthError) {
        throw new HttpError(401, 'UNAUTHORIZED', error.message);
      }
      if (error instanceof SkillMatrixApiError) {
        request.log.warn({ errorName: error.name, status: error.status }, 'Матрица компетенций недоступна');
        throw new HttpError(
          502,
          'UPSTREAM_ERROR',
          error.status === 0
            ? error.message
            : 'Не удалось получить данные из матрицы компетенций.',
        );
      }
      if (error instanceof SkillMatrixMappingError) {
        request.log.warn({ errorName: error.name }, 'Некорректные данные матрицы компетенций');
        throw new HttpError(502, 'UPSTREAM_ERROR', error.message);
      }
      throw error;
    }
  });
}
