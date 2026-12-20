import fs from 'node:fs';
import path from 'node:path';
import { getCriteriaCard, getCriteriaVersion, loadCriteriaSeed } from '../core/criteria/index.js';
import { loadTasks } from '../core/tasks/index.js';
import { matchTaskCompetence } from '../core/matching/index.js';
import {
  buildEvidencePack,
  buildEvidencePlan,
  formatEvidencePackMarkdown,
} from '../core/evidence/index.js';

function resolveContext(taskId: string, competenceId: number) {
  const criteriaSeed = loadCriteriaSeed();
  const card = getCriteriaCard(criteriaSeed, competenceId);
  if (!card) throw new Error(`Компетенция ${competenceId} отсутствует в criteria.seed.json`);
  const { tasks } = loadTasks();
  const task = tasks.find((t) => t.taskId === taskId);
  if (!task) throw new Error(`Задача ${taskId} не найдена в tasks.seed.json`);
  if (task.projectType !== 'work') throw new Error(`Задача ${taskId} не является рабочей (projectType=${task.projectType})`);
  const suggestion = matchTaskCompetence(task, card, getCriteriaVersion(criteriaSeed));
  if (suggestion.verdict === 'not_match') {
    throw new Error(`Совпадение задачи ${taskId} с компетенцией ${competenceId} не найдено`);
  }
  return { card, task, suggestion };
}

function parseEvidenceArgs(args: string[]): { ids: string[]; out?: string; asJson: boolean } {
  const asJson = args.includes('--json');
  const outIdx = args.indexOf('--out');
  const out = outIdx >= 0 ? args[outIdx + 1] : undefined;
  if (outIdx >= 0 && (!out || out.startsWith('--'))) {
    throw new Error('Флаг --out требует путь к файлу');
  }
  if (out && asJson) throw new Error('Нельзя одновременно использовать --out и --json');
  const ids: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out') {
      i += 1;
      continue;
    }
    if (!args[i].startsWith('--')) ids.push(args[i]);
  }
  return { ids, out, asJson };
}

export function runPlanCommand(args: string[]): void {
  const { ids, asJson } = parseEvidenceArgs(args);
  const competenceId = Number(ids[0]);
  const taskId = ids[1];
  if (!Number.isFinite(competenceId) || !taskId) {
    console.error('Использование: plan <competenceId> <taskId> [--json]');
    process.exit(1);
  }
  const { card, suggestion } = resolveContext(taskId, competenceId);
  const plan = buildEvidencePlan(suggestion, card);
  if (asJson) {
    console.log(JSON.stringify(plan, null, 2));
    return;
  }
  console.log(`План доказательств: ${plan.competenceId} — ${plan.competenceName} (${plan.taskId}) [${plan.verdict}, ${plan.confidence}]`);
  for (const item of plan.items) console.log(`- [${item.status === 'done' ? 'x' : ' '}] ${item.checklistItem}`);
  if (plan.actions.length) {
    console.log('Действия:');
    plan.actions.forEach((a, i) => console.log(`${i + 1}. ${a.action} (ожидается: ${a.expectedArtifact})`));
  }
}

export function runPackCommand(args: string[]): void {
  const { ids, out, asJson } = parseEvidenceArgs(args);
  const competenceId = Number(ids[0]);
  const taskId = ids[1];
  if (!Number.isFinite(competenceId) || !taskId) {
    console.error('Использование: pack <competenceId> <taskId> [--out <path>] [--json]');
    process.exit(1);
  }
  const { card, task, suggestion } = resolveContext(taskId, competenceId);
  const pack = buildEvidencePack(suggestion, card, task);
  if (asJson) {
    console.log(JSON.stringify(pack, null, 2));
    return;
  }
  const markdown = formatEvidencePackMarkdown(pack);
  if (out) {
    const filePath = path.resolve(out);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, markdown + '\n', 'utf8');
    console.log(`Пакет сохранён: ${filePath}`);
    return;
  }
  console.log(markdown);
}
