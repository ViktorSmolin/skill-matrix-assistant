import { getCriteriaCard, getCriteriaVersion, loadCriteriaSeed, type CriteriaCard } from '../core/criteria/index.js';
import { loadMatrixSeed } from '../core/matrix/index.js';
import { loadTasks, type TaskCard } from '../core/tasks/index.js';
import { matchCompetence, matchTask, type MatchSuggestion } from '../core/matching/index.js';
import { scoreMatchesWithLlm } from '../core/llm/index.js';
import { createProvider } from '../core/llm/providers.js';

function printMatches(matches: MatchSuggestion[]): void {
  if (matches.length === 0) {
    console.log('Совпадений нет.');
    return;
  }
  console.log(`Найдено совпадений: ${matches.length}`);
  matches.forEach((m, i) => {
    console.log(`${i + 1}. ${m.taskId} → ${m.competenceId} — ${m.competenceName} [${m.verdict}, ${m.confidence}]`);
    if (m.matchedCriteria.length) console.log(`   Уже есть: ${m.matchedCriteria.join('; ')}`);
    if (m.missingEvidence.length) console.log(`   Не хватает: ${m.missingEvidence.join('; ')}`);
  });
}

export async function runMatchCommand(args: string[]): Promise<void> {
  const mode = args[0];
  const asJson = args.includes('--json');
  const useLlm = args.includes('--llm');
  const rawId = args.slice(1).find((a) => !a.startsWith('--'));
  if (!rawId || (mode !== 'task' && mode !== 'competence')) {
    console.error('Использование: match task <taskId> [--llm] [--json] | match competence <id> [--json]');
    process.exit(1);
  }
  const criteria = loadCriteriaSeed();
  const { tasks } = loadTasks();
  let matches: MatchSuggestion[];
  if (mode === 'task') {
    const task = findTask(tasks, rawId);
    if (useLlm) {
      matches = await matchWithLlm(task, criteria.competencies, criteria);
    } else {
      matches = matchTask(task, criteria.competencies, getCriteriaVersion(criteria));
    }
  } else {
    const id = Number(rawId);
    if (!Number.isFinite(id)) throw new Error(`Некорректный id компетенции: ${rawId}`);
    matches = matchCompetence(id, tasks, criteria);
  }
  if (asJson) console.log(JSON.stringify(matches, null, 2));
  else printMatches(matches);
}

function findTask(tasks: TaskCard[], taskId: string): TaskCard {
  const task = tasks.find((t) => t.taskId === taskId);
  if (!task) throw new Error(`Задача ${taskId} не найдена в tasks.seed.json`);
  return task;
}

async function matchWithLlm(
  task: TaskCard,
  cards: CriteriaCard[],
  criteriaSeed: ReturnType<typeof loadCriteriaSeed>,
): Promise<MatchSuggestion[]> {
  const provider = createProvider();
  const deterministic = matchTask(task, cards, getCriteriaVersion(criteriaSeed));
  const deterministicIds = new Set(deterministic.map((m) => m.competenceId));
  const candidateCards = deterministic.length
    ? cards.filter((c) => deterministicIds.has(c.id))
    : cards.slice(0, 5);
  const result = await scoreMatchesWithLlm(task, candidateCards, provider);
  if (!result.ok) throw new Error(`LLM: ${result.error}`);
  const matrixVersion = loadMatrixSeed().version;
  const criteriaVersion = getCriteriaVersion(criteriaSeed);
  return result.matches.map((decision) => {
    const card = getCriteriaCard(criteriaSeed, decision.competenceId);
    return {
      taskId: task.taskId,
      competenceId: decision.competenceId,
      competenceName: card?.name ?? `Компетенция ${decision.competenceId}`,
      verdict: decision.verdict,
      confidence: decision.confidence,
      matchedCriteria: decision.matchedCriteria,
      missingEvidence: decision.missingEvidence,
      evidenceQuotes: decision.evidenceQuotes,
      recommendedArtifacts: [],
      criteriaVersion,
      matrixVersion,
    };
  });
}
