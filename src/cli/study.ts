import { loadCriteriaSeed } from '../core/criteria/index.js';
import { buildStudyPlan, formatStudyPlanText, loadResourcesSeed } from '../core/learning/index.js';

export function runStudyCommand(args: string[]): void {
  const asJson = args.includes('--json');
  const rawId = args.find((a) => !a.startsWith('--'));
  const id = Number(rawId);
  if (!rawId || !Number.isFinite(id)) {
    console.error('Использование: study <competenceId> [--json]');
    process.exit(1);
  }
  const criteria = loadCriteriaSeed();
  const resources = loadResourcesSeed();
  const now = process.env.APP_NOW ? new Date(process.env.APP_NOW) : new Date();
  const plan = buildStudyPlan(id, criteria, resources, now);
  if (asJson) console.log(JSON.stringify(plan, null, 2));
  else console.log(formatStudyPlanText(plan));
}
