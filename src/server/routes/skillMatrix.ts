import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import {
  MATRIX_UPLOAD_MAX_BYTES,
  MatrixImportError,
  importMatrixFromXlsx,
} from '../../core/matrix/importExcel.js';
import { loadMatrixSeed } from '../../core/matrix/index.js';
import {
  SkillMatrixApiError,
  SkillMatrixAuthError,
  SkillMatrixMappingError,
  syncSkillMatrix,
} from '../../core/skillMatrix/index.js';
import type { ServerConfig } from '../config.js';
import { HttpError } from '../errors.js';

const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Регистрирует синхронизацию профиля и импорт Excel-матрицы. */
export function registerSkillMatrixRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.addContentTypeParser(
    [XLSX_CONTENT_TYPE, 'application/octet-stream'],
    { parseAs: 'buffer', bodyLimit: MATRIX_UPLOAD_MAX_BYTES },
    (_request, body, done) => done(null, body),
  );

  app.post<{ Querystring: { fileName?: string } }>(
    '/api/skill-matrix/matrix/import',
    { bodyLimit: MATRIX_UPLOAD_MAX_BYTES },
    async (request) => {
      const body = request.body;
      if (!Buffer.isBuffer(body) || body.length === 0) {
        throw new HttpError(400, 'BAD_REQUEST', 'Загрузите файл Excel (.xlsx) с матрицей.');
      }

      let thresholds;
      try {
        thresholds = loadMatrixSeed(config.matrixPath).thresholds;
      } catch (error) {
        request.log.error(
          { errorName: error instanceof Error ? error.name : 'unknown' },
          'Не удалось прочитать текущую матрицу',
        );
        throw new HttpError(500, 'INTERNAL_ERROR', 'Текущая матрица повреждена или не найдена.');
      }

      try {
        const outcome = importMatrixFromXlsx(body, {
          fileName: request.query.fileName ?? 'matrix.xlsx',
          thresholds,
          now: config.now ? new Date(config.now) : undefined,
        });

        const matrixPath = path.resolve(config.matrixPath);
        const tempPath = `${matrixPath}.${process.pid}.${Date.now()}.tmp`;
        try {
          fs.writeFileSync(tempPath, `${JSON.stringify(outcome.matrix, null, 2)}\n`, 'utf8');
          loadMatrixSeed(tempPath);
          fs.renameSync(tempPath, matrixPath);
        } catch (error) {
          try {
            fs.rmSync(tempPath, { force: true });
          } catch {
            // Временный файл уже удалён или недоступен.
          }
          throw error;
        }

        return {
          fileName: outcome.fileName,
          sheetName: outcome.sheetName,
          version: outcome.version,
          importedAt: outcome.importedAt,
          counts: outcome.counts,
          warnings: outcome.warnings,
        };
      } catch (error) {
        if (error instanceof MatrixImportError) {
          throw new HttpError(400, 'BAD_REQUEST', error.message);
        }
        request.log.warn(
          { errorName: error instanceof Error ? error.name : 'unknown' },
          'Не удалось импортировать Excel-матрицу',
        );
        throw new HttpError(500, 'INTERNAL_ERROR', 'Не удалось сохранить матрицу.');
      }
    },
  );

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
