/** Разобранный hash-маршрут UI. */
export type Route =
  | { name: 'progress' }
  | { name: 'confirmed' }
  | { name: 'tasks' }
  | { name: 'task'; taskId: string }
  | { name: 'evidence'; taskId: string; competenceId: number }
  | { name: 'not_found' };

export const DEFAULT_HASH = '#/progress';

/** Ссылка на карточку задачи с URL-кодированием taskId. */
export function taskHash(taskId: string): string {
  return `#/tasks/${encodeURIComponent(taskId)}`;
}

/** Ссылка на пакет доказательств с URL-кодированием taskId. */
export function evidenceHash(taskId: string, competenceId: number): string {
  return `#/tasks/${encodeURIComponent(taskId)}/competences/${competenceId}`;
}

/** Разбирает hash в маршрут; битый или неизвестный hash даёт not_found. */
export function parseHashRoute(rawHash: string): Route {
  const path = rawHash.replace(/^#/, '') || '/progress';
  const segments = path.split('/').filter(Boolean);

  let decoded: string[];
  try {
    decoded = segments.map((segment) => decodeURIComponent(segment));
  } catch {
    return { name: 'not_found' };
  }

  if (decoded.length === 1 && decoded[0] === 'progress') return { name: 'progress' };
  if (decoded.length === 1 && decoded[0] === 'confirmed') return { name: 'confirmed' };
  if (decoded.length === 1 && decoded[0] === 'tasks') return { name: 'tasks' };
  if (decoded.length === 2 && decoded[0] === 'tasks' && decoded[1]) {
    return { name: 'task', taskId: decoded[1] };
  }
  if (
    decoded.length === 4 &&
    decoded[0] === 'tasks' &&
    decoded[1] &&
    decoded[2] === 'competences'
  ) {
    const rawId = decoded[3];
    if (!/^\d+$/.test(rawId)) return { name: 'not_found' };
    const competenceId = Number(rawId);
    if (!Number.isSafeInteger(competenceId) || competenceId <= 0) return { name: 'not_found' };
    return { name: 'evidence', taskId: decoded[1], competenceId };
  }

  return { name: 'not_found' };
}
