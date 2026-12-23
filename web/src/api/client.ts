import type {
  CompetenceDetail,
  DeleteTaskResult,
  EvidencePack,
  EvidencePlan,
  HumanDescriptionResult,
  ImportSummary,
  MatchSuggestion,
  MaterialSearchResult,
  MatrixImportResult,
  MatrixListResult,
  ProgressSnapshot,
  SkillMatrixSyncResult,
  TaskCard,
} from './types';
import {
  competencePath,
  humanDescriptionPath,
  materialsSearchPath,
  matrixCompetencesPath,
  packMarkdownPath,
  packPath,
  planPath,
  taskMatchesPath,
  taskPath,
} from './urls';

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

/** Ошибка HTTP-клиента с кодом и статусом ответа. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const REQUEST_TIMEOUT_MS = 15000;

/** Проверяет, что базовый URL API пустой или относительный (same-origin). */
export function resolveApiBaseUrl(raw: string | undefined): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith('//')) {
    throw new ApiError(
      0,
      'CONFIG_ERROR',
      'VITE_API_BASE_URL должен быть относительным путём или пустым.',
    );
  }
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

/** Разбирает серверный конверт ошибки; при неожиданном теле возвращает общее сообщение. */
export function parseApiErrorPayload(status: number, body: string): ApiError {
  try {
    const parsed = JSON.parse(body) as ApiErrorPayload;
    const message = parsed?.error?.message;
    if (typeof message === 'string' && message.trim()) {
      return new ApiError(status, parsed.error?.code ?? 'HTTP_ERROR', message);
    }
  } catch {
    // тело не JSON — используем общее сообщение
  }
  const message =
    status >= 500
      ? 'Сервер не смог обработать запрос. Попробуйте ещё раз.'
      : `Запрос завершился с ошибкой (${status}).`;
  return new ApiError(status, 'HTTP_ERROR', message);
}

function mapRequestError(error: unknown, timedOut: boolean): never {
  if (error instanceof ApiError) throw error;
  if (timedOut) {
    throw new ApiError(0, 'TIMEOUT', 'Сервер не ответил вовремя. Попробуйте ещё раз.');
  }
  if (error instanceof Error && error.name === 'AbortError') throw error;
  throw new ApiError(0, 'NETWORK', 'Не удалось связаться с сервером. Проверьте, что API запущен.');
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  rawBody?: BodyInit;
  contentType?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  parse?: 'json' | 'text';
  timeoutMs?: number;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? REQUEST_TIMEOUT_MS);

  const onAbort = (): void => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    const baseUrl = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
    const headers: Record<string, string> = { ...options.headers };
    let body: BodyInit | undefined;
    if (options.rawBody !== undefined) {
      if (options.contentType) headers['content-type'] = options.contentType;
      body = options.rawBody;
    } else if (options.body !== undefined) {
      headers['content-type'] = 'application/json';
      body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await fetch(`${baseUrl}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body,
        signal: controller.signal,
      });
    } catch (error) {
      mapRequestError(error, timedOut);
    }

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw parseApiErrorPayload(response.status, errorBody);
    }

    let text: string;
    try {
      text = await response.text();
    } catch (error) {
      mapRequestError(error, timedOut);
    }

    if (options.parse === 'text') return text as T;
    if (!text) return null as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError(
        response.status,
        'BAD_RESPONSE',
        'Сервер вернул некорректный ответ. Попробуйте ещё раз.',
      );
    }
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onAbort);
  }
}

/** Загружает снимок прогресса к цели. */
export function getProgress(signal?: AbortSignal): Promise<ProgressSnapshot> {
  return request<ProgressSnapshot>('/api/progress', { signal });
}

/** Загружает полный список актуальных компетенций матрицы. */
export function getMatrixCompetences(signal?: AbortSignal): Promise<MatrixListResult> {
  return request<MatrixListResult>(matrixCompetencesPath(), { signal });
}

/** Загружает агрегированную карточку компетенции. */
export function getCompetenceDetail(
  competenceId: number,
  signal?: AbortSignal,
): Promise<CompetenceDetail> {
  return request<CompetenceDetail>(competencePath(competenceId), { signal });
}

/** Перерабатывает описание компетенции человеческим языком через DeepSeek Harness. */
export function getHumanDescription(
  competenceId: number,
  signal?: AbortSignal,
): Promise<HumanDescriptionResult> {
  return request<HumanDescriptionResult>(humanDescriptionPath(competenceId), {
    method: 'POST',
    signal,
    timeoutMs: 180_000,
  });
}

/** Ищет учебные материалы компетенции через DeepSeek Harness. */
export function searchCompetenceMaterials(
  competenceId: number,
  signal?: AbortSignal,
): Promise<MaterialSearchResult> {
  return request<MaterialSearchResult>(materialsSearchPath(competenceId), {
    method: 'POST',
    signal,
    timeoutMs: 180_000,
  });
}

/** Загружает список рабочих задач. */
export function getTasks(signal?: AbortSignal): Promise<{ items: TaskCard[] }> {
  return request<{ items: TaskCard[] }>('/api/tasks', { signal });
}

/** Загружает карточку рабочей задачи; taskId кодируется в URL. */
export function getTask(taskId: string, signal?: AbortSignal): Promise<TaskCard> {
  return request<TaskCard>(taskPath(taskId), { signal });
}

/** Удаляет рабочую задачу по id; taskId кодируется в URL. */
export function deleteTask(taskId: string, signal?: AbortSignal): Promise<DeleteTaskResult> {
  return request<DeleteTaskResult>(taskPath(taskId), { method: 'DELETE', signal });
}

/** Импортирует задачи из JSON-массива или объекта с полем tasks. */
export function importTasks(payload: unknown, signal?: AbortSignal): Promise<ImportSummary> {
  return request<ImportSummary>('/api/tasks/import', {
    method: 'POST',
    body: payload,
    signal,
  });
}

/** Загружает детерминированные матчи задачи с компетенциями. */
export function getTaskMatches(taskId: string, signal?: AbortSignal): Promise<MatchSuggestion[]> {
  return request<MatchSuggestion[]>(taskMatchesPath(taskId), { signal });
}

/** Загружает план доказательств по паре «задача + компетенция». */
export function getEvidencePlan(
  taskId: string,
  competenceId: number,
  signal?: AbortSignal,
): Promise<EvidencePlan> {
  return request<EvidencePlan>(planPath(taskId, competenceId), { signal });
}

/** Загружает пакет доказательств по паре «задача + компетенция». */
export function getEvidencePack(
  taskId: string,
  competenceId: number,
  signal?: AbortSignal,
): Promise<EvidencePack> {
  return request<EvidencePack>(packPath(taskId, competenceId), { signal });
}

/** Загружает пакет доказательств в формате Markdown. */
export function getEvidencePackMarkdown(
  taskId: string,
  competenceId: number,
  signal?: AbortSignal,
): Promise<string> {
  return request<string>(packMarkdownPath(taskId, competenceId), { signal, parse: 'text' });
}

/** Загружает Excel-файл матрицы компетенций на сервер. */
export function importMatrix(file: File, signal?: AbortSignal): Promise<MatrixImportResult> {
  return request<MatrixImportResult>(
    `/api/skill-matrix/matrix/import?fileName=${encodeURIComponent(file.name)}`,
    {
      method: 'POST',
      rawBody: file,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      signal,
    },
  );
}

/** Синхронизирует профиль и официальный план с матрицей компетенций по токену Keycloak. */
export function syncSkillMatrix(
  token: string,
  signal?: AbortSignal,
): Promise<SkillMatrixSyncResult> {
  return request<SkillMatrixSyncResult>('/api/skill-matrix/sync', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    signal,
  });
}
