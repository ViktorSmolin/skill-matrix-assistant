import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

/** Коды ошибок HTTP API, которые отдаются клиенту. */
export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'PAYLOAD_TOO_LARGE'
  | 'UPSTREAM_ERROR'
  | 'HARNESS_UNAVAILABLE'
  | 'HARNESS_ERROR'
  | 'HARNESS_TIMEOUT'
  | 'INVALID_RESPONSE'
  | 'EMPTY_DESCRIPTION'
  | 'INTERNAL_ERROR';

/** Ошибка маршрута с явным HTTP-статусом и кодом ответа. */
export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;

  constructor(statusCode: number, code: ErrorCode, message: string) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/** Собирает единый JSON-конверт ошибки для API. */
export function formatError(code: ErrorCode, message: string): { error: { code: ErrorCode; message: string } } {
  return { error: { code, message } };
}

/** Регистрирует 404 и единый обработчик ошибок без утечки stack trace и путей. */
export function registerErrorHandlers(app: FastifyInstance): void {
  app.setNotFoundHandler((_request: FastifyRequest, reply: FastifyReply) => {
    reply.code(404).send(formatError('NOT_FOUND', 'Маршрут не найден'));
  });

  app.setErrorHandler((error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    if (error instanceof HttpError) {
      reply.code(error.statusCode).send(formatError(error.code, error.message));
      return;
    }

    const statusCode = typeof error.statusCode === 'number' ? error.statusCode : undefined;
    if (statusCode === 413 || error.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      reply.code(413).send(formatError('PAYLOAD_TOO_LARGE', 'Слишком большое тело запроса'));
      return;
    }

    if (
      statusCode === 400 ||
      error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' ||
      error.code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE' ||
      error.code === 'FST_ERR_VALIDATION'
    ) {
      reply.code(400).send(formatError('BAD_REQUEST', 'Некорректный запрос'));
      return;
    }

    request.log.error(
      { errorName: error.name, errorCode: error.code ?? 'UNKNOWN' },
      'Необработанная ошибка сервера',
    );
    reply.code(500).send(formatError('INTERNAL_ERROR', 'Внутренняя ошибка сервера'));
  });
}
