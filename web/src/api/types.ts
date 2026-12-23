/** Прогресс по одной категории матрицы. */
export interface CategoryProgress {
  id: number;
  name: string;
  score: number;
  nextThreshold: number | null;
  targetThreshold: number;
  missing: number;
  affectsLevel: boolean;
}

/** Сводка пробелов по кластеру компетенций. */
export interface ClusterGap {
  cluster: string;
  total: number;
  studying: number;
  notStarted: number;
}

/** Очередное действие из очереди к цели. */
export interface NextAction {
  competenceId: number;
  priority: string;
  status: 'studying' | 'not_started';
  points: number;
  cluster: string;
  name: string;
}

/** Официальный снимок уровней и пробелов из матрицы компетенций. */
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

/** Компетенция из профиля сотрудника с названием из матрицы. */
export interface ProfileCompetenceView {
  competenceId: number;
  name: string;
  category: string;
  cluster: string;
  knowledge?: string;
  date?: string;
}

/** Снимок прогресса, который отдаёт API. */
export interface ProgressSnapshot {
  approvedLevel: string | null;
  earnedLevel: string;
  nextLevel: string | null;
  targetLevel: string;
  categories: CategoryProgress[];
  missing: {
    total: number;
    byCategory: Record<string, number>;
    byCluster: ClusterGap[];
    byStatus: { studying: number; not_started: number };
  };
  nextActions: NextAction[];
  alerts: string[];
  official: OfficialPlanSnapshot | null;
  studying: ProfileCompetenceView[];
  confirmed: ProfileCompetenceView[];
}

/** Свежий материал из плана изучения. */
export interface StudyPlanResource {
  title: string;
  url: string;
  sourceType: string;
  expiresAt: string;
  fresh: boolean;
}

/** План изучения компетенции из Learning Coach. */
export interface StudyPlan {
  competenceId: number;
  competenceName: string;
  reason: 'knowledge_gap';
  concepts: string[];
  resources: StudyPlanResource[];
  practice: { action: string; expectedArtifact: string };
  selfCheck: string[];
  status: 'planned';
}

/** Требования к защите из карточки критериев. */
export interface CompetenceRequirements {
  threshold: string;
  evidencePackage: string[];
  taskChecklist: string[];
}

/** Переработанное человеческим языком описание компетенции. */
export interface HumanDescriptionResult {
  humanDescription: string;
  cached: boolean;
  generatedAt: string;
}

/** Компетенция в полном списке матрицы. */
export interface MatrixCompetenceItem {
  id: number;
  name: string;
  category: string;
  cluster: string;
}

/** Полный список актуальных компетенций матрицы. */
export interface MatrixListResult {
  items: MatrixCompetenceItem[];
  total: number;
  version: string;
}

/** Агрегированная карточка компетенции для экрана #/competences/:id. */
export interface CompetenceDetail {
  id: number;
  name: string;
  category: string;
  cluster: string;
  description: string | null;
  controlEvaluationTools: string | null;
  usefulResources: string | null;
  indicator: string | null;
  requirements: CompetenceRequirements | null;
  approver: string | null;
  studyPlan: StudyPlan | null;
}

/** Материал, найденный DeepSeek Harness. */
export interface CompetenceMaterial {
  title: string;
  url: string;
  source: string;
  snippet: string;
  reason: string;
}

/** Ответ поиска учебных материалов через DeepSeek Harness. */
export interface MaterialSearchResult {
  materials: CompetenceMaterial[];
  sessionId: string | null;
}

/** Итог импорта Excel-матрицы компетенций. */
export interface MatrixImportResult {
  fileName: string;
  sheetName: string;
  version: string;
  importedAt: string;
  counts: {
    total: number;
    actual: number;
    byCategory: Record<string, number>;
    clusters: number;
  };
  warnings: string[];
}

/** Итог синхронизации с матрицей компетенций. */
export interface SkillMatrixSyncResult {
  syncedAt: string;
  personId: number;
  specId: number;
  approvedLevel: string | null;
  previousTargetLevel: string;
  targetLevel: string;
  confirmedCount: number;
  studyingCount: number;
  official: OfficialPlanSnapshot;
}

/** Артефакт задачи (PR, CI, отчёт, ссылка). */
export interface Artifact {
  type: string;
  url?: string;
  label?: string;
  summary?: string;
}

/** Карточка рабочей задачи из API. */
export interface TaskCard {
  taskId: string;
  source: string;
  project: string;
  projectType: 'work' | 'pet' | 'unknown';
  title: string;
  description: string;
  acceptanceCriteria: string[];
  url?: string;
  artifacts: Artifact[];
  rawText: string;
  qualityFlags: { hasAC: boolean; hasArtifacts: boolean; secretsDetected: boolean };
  revision: number;
  createdAt: string;
  updatedAt: string;
}

/** Вердикт детерминированного матчера. */
export type MatchVerdict = 'needs_evidence' | 'ready_for_review' | 'not_match';

/** Предложение сопоставления задачи с компетенцией. */
export interface MatchSuggestion {
  taskId: string;
  competenceId: number;
  competenceName: string;
  verdict: MatchVerdict;
  confidence: number;
  matchedCriteria: string[];
  missingEvidence: string[];
  evidenceQuotes: string[];
  recommendedArtifacts: string[];
  criteriaVersion: string;
  matrixVersion: string;
}

/** Пункт плана доказательств по критерию. */
export interface EvidenceItem {
  checklistItem: string;
  status: 'done' | 'missing';
  evidence?: string;
}

/** Действие по устранению пробела доказательств. */
export interface EvidenceAction {
  action: string;
  expectedArtifact: string;
}

/** План доказательств по паре «задача + компетенция». */
export interface EvidencePlan {
  taskId: string;
  competenceId: number;
  competenceName: string;
  verdict: MatchVerdict;
  confidence: number;
  items: EvidenceItem[];
  actions: EvidenceAction[];
}

/** Ссылка из пакета доказательств. */
export interface EvidenceLink {
  title: string;
  url: string;
}

/** Файл из пакета доказательств. */
export interface EvidenceFile {
  name: string;
  type: string;
}

/** Пакет доказательств в формате официальной карточки. */
export interface EvidencePack {
  taskId: string;
  competenceId: number;
  competenceName: string;
  level: string;
  matrixVersion: string;
  criteriaVersion: string;
  files: EvidenceFile[];
  links: EvidenceLink[];
  defenseComment: string;
  criteriaChecklist: Array<{ item: string; status: 'done' | 'missing'; evidence: string }>;
  source: {
    description: string;
    controlEvaluationTools: string;
    indicator: string;
  };
  questionsForApprover: string[];
  history: string[];
}

/** Результат удаления задачи. */
export interface DeleteTaskResult {
  taskId: string;
  deleted: boolean;
}

/** Итог импорта задач из JSON. */
export interface ImportSummary {
  imported: number;
  updated: number;
  rejected: number;
  rejectedTasks: Array<{ taskId?: string; reason: string }>;
}
