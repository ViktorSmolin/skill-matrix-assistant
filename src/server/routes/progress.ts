import type { FastifyInstance } from 'fastify';
import { loadMatrixSeed } from '../../core/matrix/index.js';
import { calculateProgress, loadProfileAndGoal } from '../../core/profile/index.js';
import type { ServerConfig } from '../config.js';

/** Регистрирует маршрут расчёта прогресса по профилю и цели. */
export function registerProgressRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.get('/api/progress', async () => {
    const matrix = loadMatrixSeed(config.matrixPath);
    const { profile, goal } = loadProfileAndGoal(config.dataDir);
    return calculateProgress(matrix, profile, goal);
  });
}
