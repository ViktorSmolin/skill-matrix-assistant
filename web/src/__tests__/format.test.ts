import { describe, expect, it } from 'vitest';
import {
  fileSafeTaskId,
  formatConfidence,
  formatDate,
  formatPriority,
  formatVerdict,
  progressPercent,
  safeHttpUrl,
} from '../utils/format';

describe('format utils', () => {
  it('safeHttpUrl пропускает только http/https', () => {
    expect(safeHttpUrl('https://example.com/path')).toBe('https://example.com/path');
    expect(safeHttpUrl('http://example.com')).toBe('http://example.com/');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeHttpUrl(undefined)).toBeNull();
    expect(safeHttpUrl('not a url')).toBeNull();
  });

  it('форматирует уверенность, прогресс, дату и подписи', () => {
    expect(formatConfidence(78)).toBe('78%');
    expect(formatConfidence(77.6)).toBe('78%');
    expect(progressPercent(11, 34)).toBe(32);
    expect(progressPercent(50, 0)).toBe(0);
    expect(progressPercent(200, 100)).toBe(100);
    expect(formatVerdict('ready_for_review')).toBe('Готово к проверке');
    expect(formatVerdict('needs_evidence')).toBe('Нужны доказательства');
    expect(formatVerdict('not_match')).toBe('Не подходит');
    expect(formatPriority('TRAINEE_GATE')).toBe('Trainee gate');
    expect(formatDate('2026-12-17T01:00:00.000Z')).toBe('17.12.2026');
    expect(formatDate('bad-date')).toBe('bad-date');
    expect(fileSafeTaskId('AB#1001')).toBe('AB#1001');
    expect(fileSafeTaskId('A/B:C')).toBe('A-B-C');
    expect(fileSafeTaskId('   ')).toBe('task');
  });
});
