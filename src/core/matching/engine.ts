import type { CriteriaCard, CriteriaSeed } from '../criteria/index.js';
import { getCriteriaCard } from '../criteria/index.js';
import { loadMatrixSeed } from '../matrix/index.js';
import type { TaskCard } from '../tasks/index.js';

function resolveMatrixVersion(): string {
  try {
    return loadMatrixSeed().version;
  } catch {
    return 'unknown';
  }
}

export interface MatchSuggestion {
  taskId: string;
  competenceId: number;
  competenceName: string;
  verdict: 'needs_evidence' | 'ready_for_review' | 'not_match';
  confidence: number;
  matchedCriteria: string[];
  missingEvidence: string[];
  evidenceQuotes: string[];
  recommendedArtifacts: string[];
  criteriaVersion: string;
  matrixVersion: string;
}

const normalize = (s: string): string => s.toLowerCase().replace(/ё/g, 'е');
const words = (s: string): string[] => normalize(s).match(/[a-zа-я0-9]+/g) ?? [];

function inferExpectedArtifacts(card: CriteriaCard): string[] {
  const text = normalize(
    [...card.criteria.evidencePackage, ...card.criteria.taskChecklist, ...card.criteria.criterionType].join(' '),
  );
  const rules: Array<[RegExp, string]> = [
    [/спецификаци|\bspec\b/, 'spec'],
    [/harness-log|harness|\bлог/, 'log'],
    [/\bpr\b|pull request|пул-реквест/, 'pr'],
    [/тест|test/, 'test_report'],
    [/\bci\b|пайплайн|pipeline/, 'ci'],
    [/\badr\b/, 'adr'],
    [/скриншот|screenshot/, 'screenshot'],
    [/дашборд|dashboard/, 'dashboard'],
    [/tsconfig|конфиг/, 'config'],
  ];
  const expected = new Set<string>();
  for (const [re, type] of rules) if (re.test(text)) expected.add(type);
  return [...expected];
}

function evaluateCard(
  task: TaskCard,
  card: CriteriaCard,
  criteriaVersion: string,
  matrixVersion: string,
): MatchSuggestion {
  const taskText = normalize(task.rawText || [
    task.title,
    task.description,
    ...task.acceptanceCriteria,
    ...task.artifacts.map((a) => `${a.type} ${a.label ?? ''} ${a.summary ?? ''} ${a.url ?? ''}`),
  ].join('\n'));
  const signals = card.criteria.candidateTaskSignals.map((s) => normalize(s));
  const hits = signals.filter((s) => s.length > 0 && taskText.includes(s));
  const base: MatchSuggestion = {
    taskId: task.taskId,
    competenceId: card.id,
    competenceName: card.name,
    verdict: 'not_match',
    confidence: 0,
    matchedCriteria: [],
    missingEvidence: [],
    evidenceQuotes: [],
    recommendedArtifacts: [],
    criteriaVersion,
    matrixVersion,
  };
  if (hits.length === 0) return base;

  const checklist = card.criteria.taskChecklist;
  const matchedCriteria: string[] = [];
  const missingEvidence: string[] = [];
  let matchedChecklist = 0;
  for (const item of checklist) {
    const uniq = [...new Set(words(item).filter((w) => w.length >= 4))];
    const present = uniq.filter((w) => taskText.includes(w)).length;
    const ok = uniq.length === 0 || present / uniq.length >= 0.4;
    if (ok) {
      matchedChecklist += 1;
      matchedCriteria.push(item);
    } else {
      missingEvidence.push(`Не выполнен пункт чек-листа: ${item}`);
    }
  }
  const checklistCoverage = checklist.length === 0 ? 1 : matchedChecklist / checklist.length;

  const expected = inferExpectedArtifacts(card);
  const presentTypes = new Set(task.artifacts.map((a) => a.type));
  const missingTypes = expected.filter((t) => !presentTypes.has(t));
  const artifactCoverage = expected.length === 0 ? 1 : (expected.length - missingTypes.length) / expected.length;
  for (const t of missingTypes) missingEvidence.push(`Нет артефакта: ${t}`);

  const thresholdHasDigit = /\d/.test(card.criteria.threshold);
  const cleanedText = taskText.replace(/https?:\/\/\S+/g, ' ').replace(/\b[a-zа-я]+#\d+\b/gi, ' ').replace(/#\d+/g, ' ');
  const metricScore = !thresholdHasDigit || /\d/.test(cleanedText) ? 1 : 0;
  if (metricScore === 0) missingEvidence.push('Не указана метрика/число из порога критерия');

  const retrievalNorm = hits.length / Math.max(1, signals.length);
  const confidence = Math.round(
    40 * checklistCoverage + 25 * artifactCoverage + 20 * metricScore + 15 * retrievalNorm,
  );
  const verdict: MatchSuggestion['verdict'] =
    confidence >= 75 && missingEvidence.length === 0
      ? 'ready_for_review'
      : confidence >= 40
        ? 'needs_evidence'
        : 'not_match';

  const quotes: string[] = [];
  const sources = [
    task.title,
    task.description,
    ...task.acceptanceCriteria,
    ...task.artifacts.flatMap((a) => [a.label ?? '', a.summary ?? '']),
  ].filter(Boolean);
  for (const src of sources) {
    const low = normalize(src);
    if (hits.some((h) => low.includes(h))) {
      const quote = src.length > 160 ? src.slice(0, 157) : src;
      if (!quotes.includes(quote)) quotes.push(quote);
      if (quotes.length >= 3) break;
    }
  }

  return {
    ...base,
    verdict,
    confidence,
    matchedCriteria,
    missingEvidence,
    evidenceQuotes: quotes,
    recommendedArtifacts: missingTypes.map((t) => `Добавить артефакт типа ${t}`),
  };
}

export function matchTaskCompetence(
  task: TaskCard,
  card: CriteriaCard,
  criteriaVersion = 'criteria.seed.json@1.0.0',
  matrixVersion?: string,
): MatchSuggestion {
  const resolvedMatrixVersion = matrixVersion ?? resolveMatrixVersion();
  if (task.projectType !== 'work') {
    return {
      taskId: task.taskId,
      competenceId: card.id,
      competenceName: card.name,
      verdict: 'not_match',
      confidence: 0,
      matchedCriteria: [],
      missingEvidence: [],
      evidenceQuotes: [],
      recommendedArtifacts: [],
      criteriaVersion,
      matrixVersion: resolvedMatrixVersion,
    };
  }
  return evaluateCard(task, card, criteriaVersion, resolvedMatrixVersion);
}

export function matchTask(
  task: TaskCard,
  criteria: CriteriaCard[],
  criteriaVersion = 'criteria.seed.json@1.0.0',
  matrixVersion?: string,
): MatchSuggestion[] {
  if (task.projectType !== 'work') return [];
  const resolvedMatrixVersion = matrixVersion ?? resolveMatrixVersion();
  const evaluated = criteria
    .map((card) => evaluateCard(task, card, criteriaVersion, resolvedMatrixVersion))
    .filter((m) => m.verdict !== 'not_match');
  return evaluated.sort((a, b) => b.confidence - a.confidence || a.competenceId - b.competenceId).slice(0, 5);
}

export function matchCompetence(
  competenceId: number,
  tasks: TaskCard[],
  criteriaSeed: CriteriaSeed,
  matrixVersion?: string,
): MatchSuggestion[] {
  const card = getCriteriaCard(criteriaSeed, competenceId);
  if (!card) throw new Error(`Компетенция ${competenceId} отсутствует в criteria.seed.json`);
  const criteriaVersion = `criteria.seed.json@${criteriaSeed.schemaVersion || '1.0.0'}`;
  const resolvedMatrixVersion = matrixVersion ?? resolveMatrixVersion();
  const order: Record<MatchSuggestion['verdict'], number> = {
    ready_for_review: 0,
    needs_evidence: 1,
    not_match: 2,
  };
  return tasks
    .filter((t) => t.projectType === 'work')
    .map((t) => evaluateCard(t, card, criteriaVersion, resolvedMatrixVersion))
    .filter((m) => m.verdict !== 'not_match')
    .sort(
      (a, b) =>
        order[a.verdict] - order[b.verdict] ||
        b.confidence - a.confidence ||
        a.taskId.localeCompare(b.taskId),
    );
}
