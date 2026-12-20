import type { Artifact } from '../api';

export interface TaskFormFields {
  taskId: string;
  project: string;
  title: string;
  description: string;
  acceptanceCriteria: string;
  taskUrl: string;
  artifactsText: string;
}

export const EMPTY_TASK_FORM: TaskFormFields = {
  taskId: '',
  project: '',
  title: '',
  description: '',
  acceptanceCriteria: '',
  taskUrl: '',
  artifactsText: '',
};

/** Разбирает построчный список артефактов: `тип | ссылка | подпись` или просто ссылка. */
export function parseArtifactLines(raw: string): Artifact[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((part) => part.trim());
      if (parts.length === 1) {
        return { type: 'link', url: parts[0], label: parts[0] };
      }
      if (parts.length === 2) {
        return { type: 'link', url: parts[0], label: parts[1] || parts[0] };
      }
      const [type, url, label, ...rest] = parts;
      const summary = rest.join(' | ').trim();
      return {
        type: type || 'link',
        url: url || undefined,
        label: label || undefined,
        ...(summary ? { summary } : {}),
      };
    });
}

/** Преобразует артефакты задачи в строки для формы редактирования. */
export function formatArtifactLines(artifacts: Artifact[]): string {
  return artifacts
    .map((artifact) => {
      const parts = [artifact.type, artifact.url ?? '', artifact.label ?? ''];
      if (artifact.summary) parts.push(artifact.summary);
      return parts.join(' | ');
    })
    .join('\n');
}

export interface TaskPayloadResult {
  payload?: [Record<string, unknown>];
  error?: string;
}

/** Проверяет поля формы и собирает payload для POST /api/tasks/import. */
export function buildTaskPayload(fields: TaskFormFields): TaskPayloadResult {
  const taskId = fields.taskId.trim();
  const project = fields.project.trim();
  const title = fields.title.trim();
  const description = fields.description.trim();

  if (!taskId) return { error: 'Укажите номер задачи, например AB#12345.' };
  if (!project) return { error: 'Укажите проект.' };
  if (!title) return { error: 'Укажите название задачи.' };
  if (!description) return { error: 'Опишите, что сделано в задаче.' };

  const acceptanceCriteria = fields.acceptanceCriteria
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const url = fields.taskUrl.trim();
  const artifacts = parseArtifactLines(fields.artifactsText);

  return {
    payload: [
      {
        taskId,
        project,
        projectType: 'work',
        title,
        description,
        acceptanceCriteria,
        ...(url ? { url } : {}),
        artifacts,
      },
    ],
  };
}
