import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getCriteriaCard, type CriteriaSeed } from '../criteria/index.js';

const PROJECT_ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const DAY_MS = 24 * 60 * 60 * 1000;

export interface Resource {
  competenceId: number;
  title: string;
  url: string;
  sourceType: string;
  concepts: string[];
  verifiedAt: string | null;
  ttlDays: number;
}

export interface ResourcesSeed {
  schemaVersion: string;
  resources: Resource[];
}

export interface StudyPlan {
  competenceId: number;
  competenceName: string;
  reason: 'knowledge_gap';
  concepts: string[];
  resources: Array<{
    title: string;
    url: string;
    sourceType: string;
    expiresAt: string;
    fresh: boolean;
  }>;
  practice: { action: string; expectedArtifact: string };
  selfCheck: string[];
  status: 'planned';
}

export function resolveResourcesPath(explicitPath?: string): string {
  if (explicitPath) return path.resolve(explicitPath);
  if (process.env.APP_RESOURCES_PATH) return path.resolve(process.env.APP_RESOURCES_PATH);
  return path.join(PROJECT_ROOT, 'resources.seed.json');
}

export function loadResourcesSeed(resourcesPath?: string): ResourcesSeed {
  const filePath = resolveResourcesPath(resourcesPath);
  if (!fs.existsSync(filePath)) throw new Error(`Не найден файл материалов: ${filePath}`);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8')) as ResourcesSeed;
  if (!data || !Array.isArray(data.resources)) throw new Error('В resources.seed.json отсутствует массив resources');
  return data;
}

export function isResourceFresh(resource: Resource, now: Date = new Date()): boolean {
  if (!resource.verifiedAt) return false;
  const verified = Date.parse(resource.verifiedAt);
  if (Number.isNaN(verified)) return false;
  return now.getTime() <= verified + resource.ttlDays * DAY_MS;
}

export function buildStudyPlan(
  competenceId: number,
  criteriaSeed: CriteriaSeed,
  resourcesSeed: ResourcesSeed,
  now: Date = new Date(),
): StudyPlan {
  const card = getCriteriaCard(criteriaSeed, competenceId);
  if (!card) throw new Error(`Компетенция ${competenceId} отсутствует в criteria.seed.json`);
  const concepts = card.criteria.taskChecklist.slice(0, 5);
  const priority: Record<string, number> = { official_docs: 0, internal_docs: 1, internal_doc: 1 };
  const fresh = resourcesSeed.resources
    .filter((r) => r.competenceId === competenceId && isResourceFresh(r, now))
    .sort(
      (a, b) =>
        (priority[a.sourceType] ?? 2) - (priority[b.sourceType] ?? 2) ||
        a.title.localeCompare(b.title, 'ru'),
    )
    .slice(0, 3)
    .map((r) => ({
      title: r.title,
      url: r.url,
      sourceType: r.sourceType,
      expiresAt: new Date(Date.parse(String(r.verifiedAt)) + r.ttlDays * DAY_MS).toISOString(),
      fresh: true,
    }));
  const artifactParts = card.criteria.evidencePackage.slice(0, 2);
  const expectedArtifact = artifactParts.join('; ');
  return {
    competenceId,
    competenceName: card.name,
    reason: 'knowledge_gap',
    concepts,
    resources: fresh,
    practice: {
      action: `Применить на рабочей задаче: ${expectedArtifact}`,
      expectedArtifact,
    },
    selfCheck: (card.criteria.questionsForApprover ?? []).slice(0, 3),
    status: 'planned',
  };
}

export function formatStudyPlanText(plan: StudyPlan): string {
  const lines: string[] = [];
  lines.push(`План изучения: ${plan.competenceId} — ${plan.competenceName}`);
  lines.push('');
  lines.push('## Понятия');
  for (const c of plan.concepts) lines.push(`- ${c}`);
  lines.push('');
  lines.push('## Материалы');
  if (plan.resources.length === 0) lines.push('- нет свежих материалов');
  for (const r of plan.resources) lines.push(`- ${r.title} (${r.sourceType}, до ${r.expiresAt.slice(0, 10)}): ${r.url}`);
  lines.push('');
  lines.push('## Практика');
  lines.push(`- ${plan.practice.action}`);
  lines.push(`- Ожидаемый артефакт: ${plan.practice.expectedArtifact}`);
  lines.push('');
  lines.push('## Самопроверка');
  if (plan.selfCheck.length === 0) lines.push('- нет вопросов');
  for (const q of plan.selfCheck) lines.push(`- ${q}`);
  return lines.join('\n');
}
