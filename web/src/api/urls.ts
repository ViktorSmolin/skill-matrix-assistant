function assertCompetenceId(competenceId: number): number {
  if (!Number.isSafeInteger(competenceId) || competenceId <= 0) {
    throw new Error(`Некорректный id компетенции: ${competenceId}`);
  }
  return competenceId;
}

/** Путь полного списка компетенций матрицы. */
export function matrixCompetencesPath(): string {
  return '/api/competences';
}

/** Путь карточки компетенции по id. */
export function competencePath(competenceId: number): string {
  return `/api/competences/${assertCompetenceId(competenceId)}`;
}

/** Путь переработки описания компетенции через DeepSeek Harness. */
export function humanDescriptionPath(competenceId: number): string {
  return `/api/competences/${assertCompetenceId(competenceId)}/description/humanize`;
}

/** Путь поиска материалов компетенции через DeepSeek Harness. */
export function materialsSearchPath(competenceId: number): string {
  return `/api/competences/${assertCompetenceId(competenceId)}/materials/search`;
}

/** Путь карточки задачи; taskId всегда кодируется для URL. */
export function taskPath(taskId: string): string {
  return `/api/tasks/${encodeURIComponent(taskId)}`;
}

/** Путь матчей задачи. */
export function taskMatchesPath(taskId: string): string {
  return `${taskPath(taskId)}/matches`;
}

/** Путь плана доказательств по задаче и компетенции. */
export function planPath(taskId: string, competenceId: number): string {
  return `${taskPath(taskId)}/competences/${assertCompetenceId(competenceId)}/plan`;
}

/** Путь пакета доказательств по задаче и компетенции. */
export function packPath(taskId: string, competenceId: number): string {
  return `${taskPath(taskId)}/competences/${assertCompetenceId(competenceId)}/pack`;
}

/** Путь пакета доказательств в формате Markdown. */
export function packMarkdownPath(taskId: string, competenceId: number): string {
  return `${packPath(taskId, competenceId)}?format=markdown`;
}
