import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));

export interface CriteriaCard {
  id: number;
  name: string;
  cluster: string;
  category?: string;
  minLevel?: string;
  minLevelScores?: number;
  approver?: string;
  status?: {
    code?: string;
    label?: string;
    knowledge?: string;
    addedAt?: string;
    approver?: string;
  };
  source?: {
    description?: string | null;
    controlEvaluationTools?: string | null;
    usefulResources?: string | null;
    indicator?: string | null;
  };
  criteria: {
    criterionType: string[];
    threshold: string;
    evidencePackage: string[];
    taskChecklist: string[];
    candidateTaskSignals: string[];
    recommendedArtifacts?: string[];
    questionsForApprover?: string[];
    notCounted?: string[];
  };
}

export interface CriteriaSeed {
  schemaVersion: string;
  competencies: CriteriaCard[];
}

export function resolveCriteriaPath(explicitPath?: string): string {
  if (explicitPath) return path.resolve(explicitPath);
  if (process.env.APP_CRITERIA_PATH) return path.resolve(process.env.APP_CRITERIA_PATH);
  return path.join(PROJECT_ROOT, 'criteria.seed.json');
}

export function loadCriteriaSeed(criteriaPath?: string): CriteriaSeed {
  const filePath = resolveCriteriaPath(criteriaPath);
  if (!fs.existsSync(filePath)) throw new Error(`Не найден файл критериев: ${filePath}`);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8')) as CriteriaSeed;
  if (!data || !Array.isArray(data.competencies) || data.competencies.length === 0) {
    throw new Error('В критериях отсутствует список competencies');
  }
  for (const card of data.competencies) {
    const c = card?.criteria;
    if (
      !card ||
      typeof card.id !== 'number' ||
      typeof card.name !== 'string' ||
      !c ||
      !Array.isArray(c.candidateTaskSignals) ||
      !Array.isArray(c.taskChecklist) ||
      !Array.isArray(c.evidencePackage) ||
      typeof c.threshold !== 'string'
    ) {
      throw new Error(`Некорректная структура карточки критериев${card && typeof card.id === 'number' ? ` id=${card.id}` : ''}`);
    }
  }
  return data;
}

export function listCriteriaCards(seed: CriteriaSeed): CriteriaCard[] {
  return seed.competencies;
}

export function getCriteriaCard(seed: CriteriaSeed, id: number): CriteriaCard | undefined {
  return seed.competencies.find((c) => c.id === id);
}

export function getCriteriaVersion(seed: CriteriaSeed): string {
  return `criteria.seed.json@${seed.schemaVersion || '1.0.0'}`;
}
