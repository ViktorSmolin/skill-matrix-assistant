import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { CriteriaCard } from '../criteria/index.js';
import { redactText } from '../tasks/ingest.js';
import { resolveDataDir, type Artifact, type TaskCard } from '../tasks/store.js';
import type { LlmProvider } from './providers.js';

export interface LlmDecision {
  competenceId: number;
  verdict: 'needs_evidence' | 'ready_for_review';
  confidence: number;
  matchedCriteria: string[];
  missingEvidence: string[];
  evidenceQuotes: string[];
}

export interface LlmRun {
  runId: string;
  provider: string;
  model: string;
  promptId: string;
  promptVersion: string;
  inputHash: string;
  taskId: string;
  createdAt: string;
  latencyMs: number;
  ok: boolean;
  error?: string;
  responseCount?: number;
}

export interface LlmScoreResult {
  ok: boolean;
  matches: LlmDecision[];
  runId: string;
  inputHash: string;
  error?: string;
}

interface PromptEntry {
  id: string;
  version: string;
  build(input: { task: TaskCard; cards: CriteriaCard[] }): { system: string; user: string };
}

export const PROMPT_REGISTRY: Record<string, PromptEntry> = {
  'match-task': {
    id: 'match-task',
    version: '1.0.0',
    build({ task, cards }) {
      const system =
        'Ты помощник по матрице компетенций. Оцени только переданные карточки критериев. Верни строго JSON {"matches":[{"competenceId":число,"verdict":"needs_evidence"|"ready_for_review","confidence":0..100,"matchedCriteria":[],"missingEvidence":[],"evidenceQuotes":[]}]}. Не выдумывай competenceId и цитаты.';
      const taskPayload = {
        taskId: task.taskId,
        title: task.title,
        description: task.description,
        acceptanceCriteria: task.acceptanceCriteria,
        artifacts: task.artifacts.map((a) => ({ type: a.type, label: a.label, summary: a.summary, url: a.url })),
      };
      const cardsPayload = cards.slice(0, 5).map((c) => ({
        id: c.id,
        name: c.name,
        threshold: c.criteria.threshold,
        taskChecklist: c.criteria.taskChecklist,
        evidencePackage: c.criteria.evidencePackage,
        candidateTaskSignals: c.criteria.candidateTaskSignals,
      }));
      return {
        system,
        user: `Задача:\n${JSON.stringify(taskPayload)}\n\nКарточки критериев:\n${JSON.stringify(cardsPayload)}`,
      };
    },
  },
};

function taskHaystack(task: TaskCard): string {
  return [
    task.taskId,
    task.title,
    task.description,
    ...task.acceptanceCriteria,
    ...task.artifacts.flatMap((a) => [a.type, a.label ?? '', a.summary ?? '', a.url ?? '']),
  ]
    .join('\n')
    .toLowerCase();
}

function redactTask(task: TaskCard): { task: TaskCard; detected: boolean } {
  let detected = false;
  const red = (value: string): string => {
    const res = redactText(value);
    if (res.detected) detected = true;
    return res.text;
  };
  const artifacts: Artifact[] = task.artifacts.map((a) => ({
    type: a.type,
    url: a.url === undefined ? undefined : red(a.url),
    label: a.label === undefined ? undefined : red(a.label),
    summary: a.summary === undefined ? undefined : red(a.summary),
  }));
  return {
    detected,
    task: {
      ...task,
      title: red(task.title),
      description: red(task.description),
      acceptanceCriteria: task.acceptanceCriteria.map(red),
      artifacts,
    },
  };
}

export function validateLlmMatches(
  rawText: string,
  candidateIds: number[],
  sourceText: string,
): LlmDecision[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Ответ LLM не является валидным JSON');
  }
  const obj = parsed as { matches?: unknown };
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.matches)) {
    throw new Error('Ответ LLM не содержит массив matches');
  }
  const hay = sourceText.toLowerCase();
  const allowedIds = new Set(candidateIds);
  const decisions: LlmDecision[] = [];
  for (const item of obj.matches) {
    if (!item || typeof item !== 'object') throw new Error('Элемент matches не объект');
    const m = item as Record<string, unknown>;
    if (typeof m.competenceId !== 'number' || !allowedIds.has(m.competenceId)) {
      throw new Error(`Недопустимый competenceId: ${String(m.competenceId)}`);
    }
    if (m.verdict !== 'needs_evidence' && m.verdict !== 'ready_for_review') {
      throw new Error(`Недопустимый verdict: ${String(m.verdict)}`);
    }
    if (typeof m.confidence !== 'number' || m.confidence < 0 || m.confidence > 100) {
      throw new Error('Недопустимый confidence');
    }
    const arr = (key: string): string[] => {
      const v = m[key];
      if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) {
        throw new Error(`Поле ${key} должно быть массивом строк`);
      }
      return v as string[];
    };
    const matchedCriteria = arr('matchedCriteria');
    const missingEvidence = arr('missingEvidence');
    const evidenceQuotes = arr('evidenceQuotes');
    for (const quote of evidenceQuotes) {
      if (!quote.trim() || !hay.includes(quote.toLowerCase())) {
        throw new Error(`Цитата отсутствует в тексте задачи: ${quote}`);
      }
    }
    decisions.push({
      competenceId: m.competenceId,
      verdict: m.verdict,
      confidence: Math.round(m.confidence),
      matchedCriteria,
      missingEvidence,
      evidenceQuotes,
    });
  }
  return decisions;
}

function writeLlmRun(run: LlmRun, dataDir?: string): void {
  const dir = path.join(resolveDataDir(dataDir), 'llm-runs');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${run.runId}.json`), JSON.stringify(run, null, 2) + '\n', 'utf8');
}

export async function scoreMatchesWithLlm(
  task: TaskCard,
  cards: CriteriaCard[],
  provider: LlmProvider,
  opts: { dataDir?: string } = {},
): Promise<LlmScoreResult> {
  const promptEntry = PROMPT_REGISTRY['match-task'];
  const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const started = Date.now();
  let ok = false;
  let error: string | undefined;
  let matches: LlmDecision[] = [];
  let inputHash = '';
  try {
    const redacted = redactTask(task);
    const prompt = promptEntry.build({ task: redacted.task, cards });
    inputHash = crypto.createHash('sha256').update(prompt.system + '\n' + prompt.user).digest('hex');
    const raw = await provider.complete(prompt);
    matches = validateLlmMatches(raw, cards.slice(0, 5).map((c) => c.id), taskHaystack(redacted.task));
    ok = true;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const run: LlmRun = {
    runId,
    provider: provider.name,
    model: provider.model,
    promptId: promptEntry.id,
    promptVersion: promptEntry.version,
    inputHash,
    taskId: task.taskId,
    createdAt: new Date().toISOString(),
    latencyMs: Date.now() - started,
    ok,
    error,
    responseCount: matches.length,
  };
  try {
    writeLlmRun(run, opts.dataDir);
  } catch {
    // ошибка записи лога не должна нарушать контракт «без исключений»
  }
  if (!ok) return { ok: false, matches: [], runId, inputHash, error };
  return { ok: true, matches, runId, inputHash };
}
