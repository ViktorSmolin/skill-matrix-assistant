import {
  AFFECTING_CATEGORIES,
  CATEGORY_NAMES,
  LEVEL_ORDER,
  type GoalSeed,
  type LevelName,
  type MatrixCompetence,
  type MatrixSeed,
  type OfficialPlanSnapshot,
  type ProfileCompetenceView,
  type ProfileSeed,
} from '../shared/index.js';
import {
  competenceHasLevel,
  getCompetenceScoreAtLevel,
  getCompetencesByCategory,
  getMinLevel,
  getThreshold,
} from '../matrix/index.js';

export interface CategoryProgress {
  id: number;
  name: string;
  score: number;
  nextThreshold: number | null;
  targetThreshold: number;
  missing: number;
  affectsLevel: boolean;
}

export interface ClusterGap {
  cluster: string;
  total: number;
  studying: number;
  notStarted: number;
}

export interface MissingBreakdown {
  total: number;
  byCategory: Record<string, number>;
  byCluster: ClusterGap[];
  byStatus: { studying: number; not_started: number };
}

export interface NextAction {
  competenceId: number;
  priority: string;
  status: 'studying' | 'not_started';
  points: number;
  cluster: string;
  name: string;
}

export interface ProgressSnapshot {
  approvedLevel: string | null;
  earnedLevel: string;
  nextLevel: string | null;
  targetLevel: string;
  categories: CategoryProgress[];
  missing: MissingBreakdown;
  nextActions: NextAction[];
  alerts: string[];
  official: OfficialPlanSnapshot | null;
  studying: ProfileCompetenceView[];
  confirmed: ProfileCompetenceView[];
}

export function calculateProgress(
  matrix: MatrixSeed,
  profile: ProfileSeed,
  goal: GoalSeed,
): ProgressSnapshot {
  const targetLevel: LevelName = goal.targetLevel;
  const confirmedIds = new Set(profile.confirmed.map((c) => c.competenceId));
  const studyingIds = new Set(profile.studying.map((c) => c.competenceId));
  const matrixById = new Map(matrix.competencies.map((competence) => [competence.id, competence]));
  const toProfileView = (
    ref: ProfileSeed['studying'][number],
    date?: string,
  ): ProfileCompetenceView => {
    const competence = matrixById.get(ref.competenceId);
    return {
      competenceId: ref.competenceId,
      name: competence?.name ?? `Компетенция ${ref.competenceId}`,
      category: competence?.category ?? '—',
      cluster: competence?.cluster ?? '—',
      ...(ref.knowledge ? { knowledge: ref.knowledge } : {}),
      ...(date ? { date } : {}),
    };
  };
  const studying = profile.studying.map((ref) => toProfileView(ref, ref.addedAt));
  const confirmed = profile.confirmed.map((ref) => toProfileView(ref, ref.confirmedAt));

  const scoreAtLevel = (categoryId: number, level: LevelName): number =>
    getCompetencesByCategory(matrix, categoryId)
      .filter((c) => confirmedIds.has(c.id))
      .reduce((sum, c) => sum + getCompetenceScoreAtLevel(c, level), 0);

  const categoryIds = [1, 2, 3, 4];
  const missingComps: MatrixCompetence[] = [];
  const requiredByCategory = (categoryId: number): MatrixCompetence[] =>
    getCompetencesByCategory(matrix, categoryId).filter(
      (c) => competenceHasLevel(c, targetLevel) && !confirmedIds.has(c.id),
    );

  const missingByCategory: Record<string, number> = {};
  for (const categoryId of AFFECTING_CATEGORIES) {
    const required = requiredByCategory(categoryId);
    missingByCategory[CATEGORY_NAMES[categoryId]] = required.length;
    missingComps.push(...required);
  }

  // earned: максимальный уровень, где каждая влияющая категория достигает своего порога
  let earnedIndex = -1;
  for (let i = 0; i < LEVEL_ORDER.length; i++) {
    const level = LEVEL_ORDER[i];
    const ok = AFFECTING_CATEGORIES.every(
      (categoryId) => scoreAtLevel(categoryId, level) >= getThreshold(matrix, categoryId, level),
    );
    if (!ok) break;
    earnedIndex = i;
  }
  const earnedLevel = earnedIndex >= 0 ? LEVEL_ORDER[earnedIndex] : 'НЕ ОПРЕДЕЛЕН';
  const nextLevel: LevelName | null =
    earnedIndex + 1 < LEVEL_ORDER.length ? LEVEL_ORDER[earnedIndex + 1] : null;

  const categories: CategoryProgress[] = categoryIds.map((categoryId) => {
    const affectsLevel = categoryId !== 4;
    const required = affectsLevel
      ? requiredByCategory(categoryId)
      : getCompetencesByCategory(matrix, categoryId).filter(
          (c) => competenceHasLevel(c, targetLevel) && !confirmedIds.has(c.id),
        );
    return {
      id: categoryId,
      name: CATEGORY_NAMES[categoryId],
      score: scoreAtLevel(categoryId, targetLevel),
      nextThreshold: nextLevel ? getThreshold(matrix, categoryId, nextLevel) : null,
      targetThreshold: getThreshold(matrix, categoryId, targetLevel),
      missing: required.length,
      affectsLevel,
    };
  });

  const byClusterMap = new Map<string, ClusterGap>();
  for (const comp of missingComps) {
    const entry = byClusterMap.get(comp.cluster) ?? {
      cluster: comp.cluster,
      total: 0,
      studying: 0,
      notStarted: 0,
    };
    entry.total += 1;
    if (studyingIds.has(comp.id)) entry.studying += 1;
    else entry.notStarted += 1;
    byClusterMap.set(comp.cluster, entry);
  }
  const byCluster = [...byClusterMap.values()].sort(
    (a, b) => b.total - a.total || a.cluster.localeCompare(b.cluster, 'ru'),
  );
  const studyingCount = missingComps.filter((c) => studyingIds.has(c.id)).length;
  const byStatus = {
    studying: studyingCount,
    not_started: missingComps.length - studyingCount,
  };

  const priorities = Array.isArray(goal.priorities) ? goal.priorities : [];
  const missingById = new Map(missingComps.map((c) => [c.id, c]));
  const nextActions: NextAction[] = [];
  const seen = new Set<number>();

  const pushAction = (comp: MatrixCompetence, priority: string): void => {
    if (seen.has(comp.id)) return;
    seen.add(comp.id);
    nextActions.push({
      competenceId: comp.id,
      priority,
      status: studyingIds.has(comp.id) ? 'studying' : 'not_started',
      points: getCompetenceScoreAtLevel(comp, targetLevel),
      cluster: comp.cluster,
      name: comp.name,
    });
  };

  if (priorities.includes('AI_ENGINEERING_FIRST')) {
    // Сначала уже изучаемые AI-компетенции в порядке профиля
    for (const ref of profile.studying) {
      const comp = missingById.get(ref.competenceId);
      if (comp && comp.cluster === 'AI Engineering') {
        pushAction(comp, 'AI_ENGINEERING_FIRST');
      }
    }
    // Затем остальные AI-компетенции: по минимальному уровню, потом по id
    const remainingAi = missingComps
      .filter((c) => c.cluster === 'AI Engineering' && !seen.has(c.id))
      .sort(
        (a, b) =>
          LEVEL_ORDER.indexOf(getMinLevel(a)) - LEVEL_ORDER.indexOf(getMinLevel(b)) || a.id - b.id,
      );
    for (const comp of remainingAi) pushAction(comp, 'AI_ENGINEERING_FIRST');
  }

  if (priorities.includes('TRAINEE_GATE')) {
    const traineeGate = missingComps
      .filter(
        (c) =>
          AFFECTING_CATEGORIES.includes(c.categoryId as (typeof AFFECTING_CATEGORIES)[number]) &&
          competenceHasLevel(c, 'Trainee') &&
          getThreshold(matrix, c.categoryId, 'Trainee') > 0,
      )
      .sort((a, b) => a.id - b.id);
    for (const comp of traineeGate) pushAction(comp, 'TRAINEE_GATE');
  }

  if (nextActions.length === 0) {
    const fallback = missingComps
      .slice()
      .sort((a, b) => a.categoryId - b.categoryId || a.id - b.id);
    for (const comp of fallback) pushAction(comp, 'GENERAL');
  }

  const alerts: string[] = [];
  if (
    profile.approvedLevel &&
    profile.approvedLevel !== earnedLevel
  ) {
    alerts.push(
      `Утверждённый уровень ${profile.approvedLevel} отличается от заработанного ${earnedLevel}`,
    );
  }

  return {
    approvedLevel: profile.approvedLevel,
    earnedLevel,
    nextLevel,
    targetLevel,
    categories,
    missing: {
      total: missingComps.length,
      byCategory: missingByCategory,
      byCluster,
      byStatus,
    },
    nextActions,
    alerts,
    official: profile.official ?? null,
    studying,
    confirmed,
  };
}
