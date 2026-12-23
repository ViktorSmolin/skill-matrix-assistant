import Fastify, { type FastifyInstance } from 'fastify';
import type { DeepSeekHarnessService } from '../core/deepseekHarness/index.js';
import type { HumanDescriptionService } from '../core/humanDescription/index.js';
import type { ServerConfig } from './config.js';
import { registerErrorHandlers } from './errors.js';
import { registerCompetenceDetailRoutes } from './routes/competenceDetail.js';
import { registerCriteriaRoutes } from './routes/criteria.js';
import { registerEvidenceRoutes } from './routes/evidence.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerLearningRoutes } from './routes/learning.js';
import { registerMatchingRoutes } from './routes/matching.js';
import { registerProgressRoutes } from './routes/progress.js';
import { registerSkillMatrixRoutes } from './routes/skillMatrix.js';
import { registerTaskRoutes } from './routes/tasks.js';

/** Максимальный размер JSON-тела запроса — 1 МиБ. */
export const BODY_LIMIT_BYTES = 1024 * 1024;

/** Опции создания Fastify-приложения (отключение логгера в тестах). */
export interface CreateAppOptions {
  logger?: boolean;
  materialSearchService?: DeepSeekHarnessService;
  humanDescriptionService?: HumanDescriptionService;
}

/** Создаёт Fastify-приложение со всеми маршрутами и обработкой ошибок. */
export function createApp(config: ServerConfig, options: CreateAppOptions = {}): FastifyInstance {
  const useLogger = options.logger ?? config.logLevel !== 'silent';
  const app = Fastify({
    logger: useLogger ? { level: config.logLevel } : false,
    bodyLimit: BODY_LIMIT_BYTES,
  });

  registerErrorHandlers(app);
  registerHealthRoutes(app, config);
  registerProgressRoutes(app, config);
  registerCriteriaRoutes(app, config);
  registerCompetenceDetailRoutes(
    app,
    config,
    options.materialSearchService,
    options.humanDescriptionService,
  );
  registerTaskRoutes(app, config);
  registerMatchingRoutes(app, config);
  registerEvidenceRoutes(app, config);
  registerLearningRoutes(app, config);
  registerSkillMatrixRoutes(app, config);

  return app;
}

/** Создаёт приложение и запускает его на host/port из конфигурации. */
export async function startServer(
  config: ServerConfig,
  options: CreateAppOptions = {},
): Promise<FastifyInstance> {
  const app = createApp(config, options);
  await app.listen({ host: config.host, port: config.port });
  return app;
}
