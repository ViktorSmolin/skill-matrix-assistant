export type LevelName = 'Trainee' | 'Junior' | 'Junior+' | 'Middle' | 'Middle+' | 'Senior';

export const LEVEL_ORDER: LevelName[] = ['Trainee', 'Junior', 'Junior+', 'Middle', 'Middle+', 'Senior'];

export const AFFECTING_CATEGORIES = [1, 2, 3] as const;

export const CATEGORY_NAMES: Record<number, string> = {
  1: 'Основные',
  2: 'Дополнительные',
  3: 'Эффективность',
  4: 'Лидерство',
};

export interface CompetenceLevel {
  level: LevelName;
  scores: number;
}

export interface MatrixCompetence {
  id: number;
  name: string;
  category: string;
  categoryId: number;
  clusterTypeId: number;
  cluster: string;
  clusterKey?: string;
  description?: string | null;
  controlEvaluationTools?: string | null;
  usefulResources?: string | null;
  indicator?: string | null;
  levels: CompetenceLevel[];
  isActual?: boolean;
  isDraft?: boolean;
  expiredAt?: string | null;
}

export interface MatrixSeed {
  schemaVersion: string;
  kind?: string;
  version: string;
  importedAt?: string;
  matrix?: {
    specialization?: string;
    specId?: number;
    levels?: LevelName[];
    levelIds?: Record<string, number>;
  };
  competencies: MatrixCompetence[];
  thresholds: Record<string, Partial<Record<LevelName, number>>>;
  [key: string]: unknown;
}

export interface ProfileCompetenceRef {
  competenceId: number;
  knowledge?: string;
  confirmedAt?: string;
  addedAt?: string;
}

export interface ProfileCompetenceView {
  competenceId: number;
  name: string;
  category: string;
  cluster: string;
  knowledge?: string;
  date?: string;
}

export interface OfficialPlanSnapshot {
  fetchedAt: string;
  currentLevel: string | null;
  plannedLevel: string;
  currentScoresMain: number;
  currentScoresAdditional: number;
  currentScoresLeadership: number;
  remainsMain: number;
  remainsAdditional: number;
  missingCompetences: number;
  missingClusters: string[];
}

export interface ProfileSeed {
  schemaVersion?: string;
  person?: {
    id?: number;
    name?: string;
    specialization?: string;
    specId?: number;
  };
  approvedLevel: string | null;
  confirmed: ProfileCompetenceRef[];
  studying: ProfileCompetenceRef[];
  matrixVersion?: string;
  updatedAt?: string;
  official?: OfficialPlanSnapshot | null;
}

export interface GoalSeed {
  schemaVersion?: string;
  targetLevel: LevelName;
  status?: string;
  horizonWeeks?: number;
  priorities?: string[];
  milestones?: string[];
  createdAt?: string;
}
