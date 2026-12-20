import { getCriteriaCard, type CriteriaCard, type CriteriaSeed } from '../criteria/index.js';
import { buildStudyPlan, type ResourcesSeed, type StudyPlan } from '../learning/index.js';
import type { MatrixSeed } from '../shared/index.js';

const EMPTY_RESOURCES: ResourcesSeed = { schemaVersion: '1.0.0', resources: [] };

export interface CompetenceRequirements {
  threshold: string;
  evidencePackage: string[];
  taskChecklist: string[];
}

/** Агрегированные данные карточки компетенции для экрана #/competences/:id. */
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

function normalizeText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function readApprover(card: CriteriaCard): string | null {
  return normalizeText(card.approver) ?? normalizeText(card.status?.approver);
}

/** Собирает read-only деталь компетенции; null, если id отсутствует в матрице. */
export function buildCompetenceDetail(
  competenceId: number,
  matrix: MatrixSeed,
  criteriaSeed: CriteriaSeed,
  now: Date = new Date(),
): CompetenceDetail | null {
  const competence = matrix.competencies.find((item) => item.id === competenceId);
  if (!competence) return null;

  const card = getCriteriaCard(criteriaSeed, competenceId);
  const requirements: CompetenceRequirements | null = card
    ? {
        threshold: normalizeText(card.criteria.threshold) ?? '',
        evidencePackage: [...card.criteria.evidencePackage],
        taskChecklist: [...card.criteria.taskChecklist],
      }
    : null;

  return {
    id: competence.id,
    name: competence.name,
    category: competence.category,
    cluster: competence.cluster,
    description: normalizeText(competence.description),
    controlEvaluationTools: normalizeText(competence.controlEvaluationTools),
    usefulResources: normalizeText(competence.usefulResources),
    indicator: normalizeText(competence.indicator),
    requirements,
    approver: card ? readApprover(card) : null,
    studyPlan: card ? buildStudyPlan(competenceId, criteriaSeed, EMPTY_RESOURCES, now) : null,
  };
}
