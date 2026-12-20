import type { MatchVerdict } from '../api';

/** Форматирует ISO-дату в UTC как ДД.ММ.ГГГГ; при ошибке возвращает исходную строку. */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** Форматирует уверенность матчера (0–100) в проценты. */
export function formatConfidence(value: number): string {
  return `${Math.round(value)}%`;
}

/** Переводит вердикт матчера в понятную подпись. */
export function formatVerdict(verdict: MatchVerdict): string {
  if (verdict === 'ready_for_review') return 'Готово к проверке';
  if (verdict === 'needs_evidence') return 'Нужны доказательства';
  return 'Не подходит';
}

/** Переводит приоритет очереди действий в короткую подпись. */
export function formatPriority(priority: string): string {
  if (priority === 'AI_ENGINEERING_FIRST') return 'AI Engineering';
  if (priority === 'TRAINEE_GATE') return 'Trainee gate';
  if (priority === 'GENERAL') return 'Общая очередь';
  return priority;
}

/** Считает процент выполнения категории, ограничивая значение 0–100. */
export function progressPercent(value: number, target: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / target) * 100)));
}

/** Возвращает безопасный http/https URL или null для прочих схем. */
export function safeHttpUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

/** Делает taskId пригодным для имени файла, сохраняя допустимые символы вроде #. */
export function fileSafeTaskId(taskId: string): string {
  return taskId.replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '-').trim() || 'task';
}
