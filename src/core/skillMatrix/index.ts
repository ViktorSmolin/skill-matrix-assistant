import fs from 'node:fs';
import path from 'node:path';
import {
  LEVEL_ORDER,
  type GoalSeed,
  type LevelName,
  type OfficialPlanSnapshot,
  type ProfileCompetenceRef,
  type ProfileSeed,
} from '../shared/index.js';
import { loadGoalSeed, loadProfileSeed, resolveDataDir } from '../profile/index.js';

export const DEFAULT_SKILL_MATRIX_API_URL = 'https://skill-matrix.apps.ocpp.sib.evraz.com/api';

const REQUEST_TIMEOUT_MS = 15000;

interface ExternalCompetenceHandbookItem {
  id: number;
  is_actual?: boolean;
  is_draft?: boolean;
}

interface ExternalEmployeeCompetenceItem {
  competence?: { id?: number; competence_name?: string };
  knowledge?: { knowledge_type?: string | null } | null;
  confirmed_at?: string | null;
  created_at?: string | null;
}

interface ExternalLevelsResponse {
  current_name?: string | null;
  planned_name?: string | null;
  current_scores_main?: number;
  current_scores_add?: number;
  current_scores_leadership?: number;
  remains_score_main?: number;
  remains_scores_add?: number;
  missing_competences?: number;
  missing_clusters?: string[];
}

/** Ошибка авторизации внешней матрицы (истёк токен или нет прав). */
export class SkillMatrixAuthError extends Error {
  constructor(message = 'Сессия Keycloak истекла. Войдите снова.') {
    super(message);
    this.name = 'SkillMatrixAuthError';
  }
}

/** Ошибка запроса к API матрицы компетенций. */
export class SkillMatrixApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'SkillMatrixApiError';
    this.status = status;
  }
}

/** Ошибка неожиданного формата данных матрицы. */
export class SkillMatrixMappingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SkillMatrixMappingError';
  }
}

export interface SkillMatrixSyncResult {
  syncedAt: string;
  personId: number;
  specId: number;
  approvedLevel: string | null;
  previousTargetLevel: LevelName;
  targetLevel: LevelName;
  confirmedCount: number;
  studyingCount: number;
  official: OfficialPlanSnapshot;
}

export interface SyncSkillMatrixOptions {
  token: string;
  apiBaseUrl?: string;
  dataDir?: string;
  fetchImpl?: typeof fetch;
  now?: Date;
}

function toDatePart(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : iso;
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  fs.renameSync(tempPath, filePath);
}

async function fetchJson<T>(
  fetchImpl: typeof fetch,
  url: string,
  token: string,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    let response: Response;
    try {
      response = await fetchImpl(url, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new SkillMatrixApiError('Матрица компетенций не ответила вовремя.', 0);
      }
      throw new SkillMatrixApiError('Не удалось связаться с матрицей компетенций.', 0);
    }

    if (response.status === 401 || response.status === 403) {
      throw new SkillMatrixAuthError();
    }
    if (!response.ok) {
      throw new SkillMatrixApiError(
        `Матрица компетенций вернула ошибку ${response.status}.`,
        response.status,
      );
    }
    try {
      return (await response.json()) as T;
    } catch {
      throw new SkillMatrixMappingError('Матрица компетенций вернула некорректный JSON.');
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Фильтрует компетенции по актуальному справочнику и делит на подтверждённые и изучаемые. */
export function mapSkillMatrixCompetences(
  employeeCompetences: ExternalEmployeeCompetenceItem[],
  handbook: ExternalCompetenceHandbookItem[],
): { confirmed: ProfileCompetenceRef[]; studying: ProfileCompetenceRef[] } {
  const activeIds = new Set(
    handbook
      .filter((item) => item.is_actual === true && item.is_draft !== true)
      .map((item) => item.id),
  );
  const confirmed: ProfileCompetenceRef[] = [];
  const studying: ProfileCompetenceRef[] = [];

  for (const item of employeeCompetences) {
    const competenceId = item.competence?.id;
    if (!competenceId || !activeIds.has(competenceId)) continue;
    const knowledge = item.knowledge?.knowledge_type ?? undefined;
    if (item.confirmed_at) {
      confirmed.push({
        competenceId,
        ...(knowledge ? { knowledge } : {}),
        confirmedAt: toDatePart(item.confirmed_at),
      });
    } else {
      studying.push({
        competenceId,
        ...(knowledge ? { knowledge } : {}),
        ...(item.created_at ? { addedAt: toDatePart(item.created_at) } : {}),
      });
    }
  }

  const byId = (a: ProfileCompetenceRef, b: ProfileCompetenceRef): number =>
    a.competenceId - b.competenceId;
  return { confirmed: confirmed.sort(byId), studying: studying.sort(byId) };
}

/** Преобразует плановый уровень матрицы в уровень нашей модели. */
export function mapSkillMatrixTarget(levels: ExternalLevelsResponse): LevelName {
  const planned = levels.planned_name?.trim();
  if (!planned || !LEVEL_ORDER.includes(planned as LevelName)) {
    throw new SkillMatrixMappingError(
      `Матрица вернула неизвестный плановый уровень: ${planned || 'пусто'}.`,
    );
  }
  return planned as LevelName;
}

/** Сохраняет официальный снимок уровней и пробелов из API матрицы. */
export function mapOfficialPlan(
  levels: ExternalLevelsResponse,
  fetchedAt: string,
): OfficialPlanSnapshot {
  return {
    fetchedAt,
    currentLevel: levels.current_name?.trim() || null,
    plannedLevel: levels.planned_name?.trim() || '',
    currentScoresMain: Number(levels.current_scores_main ?? 0),
    currentScoresAdditional: Number(levels.current_scores_add ?? 0),
    currentScoresLeadership: Number(levels.current_scores_leadership ?? 0),
    remainsMain: Number(levels.remains_score_main ?? 0),
    remainsAdditional: Number(levels.remains_scores_add ?? 0),
    missingCompetences: Number(levels.missing_competences ?? 0),
    missingClusters: Array.isArray(levels.missing_clusters)
      ? levels.missing_clusters.filter((item): item is string => typeof item === 'string')
      : [],
  };
}

/** Тянет данные сотрудника из матрицы компетенций по Bearer-токену и обновляет seed-файлы. */
export async function syncSkillMatrix(options: SyncSkillMatrixOptions): Promise<SkillMatrixSyncResult> {
  const token = options.token.trim();
  if (!token) throw new SkillMatrixAuthError('Требуется вход через Keycloak.');

  const dataDir = resolveDataDir(options.dataDir);
  const profile = loadProfileSeed(dataDir);
  const goal = loadGoalSeed(dataDir);
  const personId = profile.person?.id;
  const specId = profile.person?.specId;
  if (!personId || !specId) {
    throw new SkillMatrixMappingError('В профиле не указаны person id или spec id.');
  }

  const baseUrl = (options.apiBaseUrl ?? DEFAULT_SKILL_MATRIX_API_URL).replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl ?? fetch;
  const [employeeCompetences, handbook, levels] = await Promise.all([
    fetchJson<ExternalEmployeeCompetenceItem[]>(
      fetchImpl,
      `${baseUrl}/person/get_competences?person_id=${encodeURIComponent(String(personId))}`,
      token,
    ),
    fetchJson<ExternalCompetenceHandbookItem[]>(
      fetchImpl,
      `${baseUrl}/competence/find_by_specialization?spec_id=${encodeURIComponent(String(specId))}`,
      token,
    ),
    fetchJson<ExternalLevelsResponse>(
      fetchImpl,
      `${baseUrl}/person/get_levels?person_id=${encodeURIComponent(String(personId))}&matrix_kind=employee`,
      token,
    ),
  ]);

  if (!Array.isArray(employeeCompetences)) {
    throw new SkillMatrixMappingError('Матрица вернула некорректный список компетенций сотрудника.');
  }
  if (!Array.isArray(handbook)) {
    throw new SkillMatrixMappingError('Матрица вернула некорректный справочник компетенций.');
  }
  if (!levels || typeof levels !== 'object') {
    throw new SkillMatrixMappingError('Матрица вернула некорректные данные об уровнях.');
  }

  const { confirmed, studying } = mapSkillMatrixCompetences(employeeCompetences, handbook);
  const targetLevel = mapSkillMatrixTarget(levels);
  const now = options.now ?? new Date();
  const syncedAt = now.toISOString();
  const official = mapOfficialPlan(levels, syncedAt);

  const updatedProfile: ProfileSeed = {
    ...profile,
    confirmed,
    studying,
    official,
    updatedAt: toDatePart(syncedAt),
  };
  const updatedGoal: GoalSeed = {
    ...goal,
    targetLevel,
  };

  writeJsonAtomic(path.join(dataDir, 'profile.seed.json'), updatedProfile);
  writeJsonAtomic(path.join(dataDir, 'goal.seed.json'), updatedGoal);

  return {
    syncedAt,
    personId,
    specId,
    approvedLevel: profile.approvedLevel,
    previousTargetLevel: goal.targetLevel,
    targetLevel,
    confirmedCount: confirmed.length,
    studyingCount: studying.length,
    official,
  };
}
