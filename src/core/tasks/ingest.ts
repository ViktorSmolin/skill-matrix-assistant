import fs from 'node:fs';
import { loadTasks, saveTasks, type Artifact, type TaskCard } from './store.js';

export interface TaskInput {
  taskId?: string;
  source?: string;
  project?: string;
  projectType?: string;
  title?: string;
  description?: string;
  acceptanceCriteria?: string[];
  url?: string;
  artifacts?: Artifact[];
}

export interface ImportSummary {
  imported: number;
  updated: number;
  rejected: number;
  rejectedTasks: Array<{ taskId?: string; reason: string }>;
}

const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/(Authorization\s*:\s*(?:Bearer|Basic)\s+)[A-Za-z0-9._~+/=-]+/gi, '$1***'],
  [/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1***'],
  [/(password\s*[=:]\s*)[^\s,;]+/gi, '$1***'],
  [/(api[_-]?key\s*[=:]\s*)[^\s,;]+/gi, '$1***'],
  [/(token\s*[=:]\s*)[^\s,;]+/gi, '$1***'],
  [/(secret\s*[=:]\s*)[^\s,;]+/gi, '$1***'],
  [/("(?:token|apiKey|password|secret|authorization)"\s*:\s*)"[^"]*"/gi, '$1"***"'],
  [/([A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|API_KEY)[A-Z0-9_]*=)[^\s]+/g, '$1***'],
  [/([?&](?:token|password|api_key|apikey|secret|access_token)=)[^&\s#]+/gi, '$1***'],
];

export function redactText(text: string): { text: string; detected: boolean } {
  let result = text;
  let detected = false;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    if (pattern.test(result)) {
      detected = true;
      pattern.lastIndex = 0;
      result = result.replace(pattern, replacement);
    }
  }
  return { text: result, detected };
}

function maskSecrets(value: string): string {
  return redactText(value).text;
}

function buildRawText(task: Omit<TaskCard, 'rawText' | 'qualityFlags' | 'revision' | 'createdAt' | 'updatedAt'>): string {
  return [
    task.title,
    task.description,
    ...task.acceptanceCriteria,
    ...task.artifacts.map((a) => `${a.type} ${a.label ?? ''} ${a.summary ?? ''} ${a.url ?? ''}`),
  ]
    .filter(Boolean)
    .join('\n');
}

export function importTasks(input: unknown, opts: { dataDir?: string; now?: string } = {}): ImportSummary {
  const list = Array.isArray(input)
    ? (input as TaskInput[])
    : input && typeof input === 'object' && Array.isArray((input as { tasks?: unknown }).tasks)
      ? ((input as { tasks: TaskInput[] }).tasks)
      : null;
  if (!list) throw new Error('Ожидается массив задач или объект с полем tasks');

  const store = loadTasks(opts.dataDir);
  const byId = new Map(store.tasks.map((t) => [t.taskId, t]));
  const summary: ImportSummary = { imported: 0, updated: 0, rejected: 0, rejectedTasks: [] };
  const now = opts.now ?? new Date().toISOString();

  for (const raw of list) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      summary.rejected += 1;
      summary.rejectedTasks.push({ reason: 'элемент задачи должен быть объектом' });
      continue;
    }
    const rawTaskId = typeof raw.taskId === 'string' ? raw.taskId.trim() : '';
    const taskIdRedaction = rawTaskId ? redactText(rawTaskId) : { text: '', detected: false };
    const taskId = taskIdRedaction.text;
    if (!taskId || typeof raw.project !== 'string' || !raw.project.trim() || typeof raw.title !== 'string' || !raw.title.trim()) {
      summary.rejected += 1;
      summary.rejectedTasks.push({ taskId: taskId || undefined, reason: 'не заполнены обязательные поля taskId/project/title' });
      continue;
    }
    if (raw.projectType !== 'work') {
      summary.rejected += 1;
      summary.rejectedTasks.push({
        taskId,
        reason: `projectType=${maskSecrets(String(raw.projectType ?? 'unknown'))}: принимаются только рабочие проекты (work)`,
      });
      continue;
    }
    let secretsDetected = taskIdRedaction.detected;
    const red = (value: string): string => {
      const res = redactText(value);
      if (res.detected) secretsDetected = true;
      return res.text;
    };
    const title = red(raw.title);
    const description = red(typeof raw.description === 'string' ? raw.description : '');
    const acceptanceCriteria = (Array.isArray(raw.acceptanceCriteria) ? raw.acceptanceCriteria : []).map((v) =>
      red(String(v)),
    );
    const artifacts = (Array.isArray(raw.artifacts) ? raw.artifacts : [])
      .filter((a): a is Artifact => Boolean(a) && typeof a === 'object' && typeof a.type === 'string')
      .map((a) => ({
        type: red(a.type),
        url: a.url === undefined ? undefined : red(String(a.url)),
        label: a.label === undefined ? undefined : red(String(a.label)),
        summary: a.summary === undefined ? undefined : red(String(a.summary)),
      }));

    const base = {
      taskId,
      source: red(typeof raw.source === 'string' ? raw.source : 'manual'),
      project: red(String(raw.project)),
      projectType: 'work' as const,
      title,
      description,
      acceptanceCriteria,
      url: raw.url === undefined ? undefined : red(String(raw.url)),
      artifacts,
    };
    const existing = byId.get(taskId);
    const task: TaskCard = {
      ...base,
      rawText: buildRawText(base),
      qualityFlags: {
        hasAC: acceptanceCriteria.length > 0,
        hasArtifacts: artifacts.length > 0,
        secretsDetected,
      },
      revision: existing ? existing.revision + 1 : 1,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };
    byId.set(taskId, task);
    if (existing) summary.updated += 1;
    else summary.imported += 1;
  }

  saveTasks([...byId.values()], opts.dataDir);
  return summary;
}

export function importTasksFromFile(filePath: string, opts: { dataDir?: string } = {}): ImportSummary {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
  } catch (error) {
    throw new Error(
      `Не удалось прочитать файл задач ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return importTasks(raw, opts);
}
