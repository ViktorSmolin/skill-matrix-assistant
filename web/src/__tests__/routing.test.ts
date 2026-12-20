import { describe, expect, it } from 'vitest';
import {
  competenceHash,
  DEFAULT_HASH,
  evidenceHash,
  parseHashRoute,
  taskHash,
} from '../routing';

describe('hash routing', () => {
  it('кодирует taskId в ссылке и восстанавливает его при разборе', () => {
    const hash = taskHash('AB#1001');
    expect(hash).toBe('#/tasks/AB%231001');
    expect(parseHashRoute(hash)).toEqual({ name: 'task', taskId: 'AB#1001' });

    const evidence = evidenceHash('AB#1001', 8375);
    expect(evidence).toBe('#/tasks/AB%231001/competences/8375');
    expect(parseHashRoute(evidence)).toEqual({
      name: 'evidence',
      taskId: 'AB#1001',
      competenceId: 8375,
    });
  });

  it('разбирает default, список задач и неизвестные/битые маршруты', () => {
    expect(parseHashRoute('')).toEqual({ name: 'progress' });
    expect(parseHashRoute(DEFAULT_HASH)).toEqual({ name: 'progress' });
    expect(parseHashRoute('#/matrix')).toEqual({ name: 'matrix' });
    expect(parseHashRoute('#/confirmed')).toEqual({ name: 'confirmed' });
    expect(parseHashRoute('#/tasks')).toEqual({ name: 'tasks' });
    expect(parseHashRoute('#/unknown')).toEqual({ name: 'not_found' });
    expect(parseHashRoute('#/tasks/%E0%A4%A')).toEqual({ name: 'not_found' });
    expect(parseHashRoute('#/tasks/AB%231/competences/abc')).toEqual({ name: 'not_found' });
    expect(parseHashRoute('#/tasks/AB%231/competences/0')).toEqual({ name: 'not_found' });
  });

  it('строит и разбирает маршрут карточки компетенции', () => {
    const hash = competenceHash(8375);
    expect(hash).toBe('#/competences/8375');
    expect(parseHashRoute(hash)).toEqual({ name: 'competence', competenceId: 8375 });
    expect(parseHashRoute('#/competences/0')).toEqual({ name: 'not_found' });
    expect(parseHashRoute('#/competences/abc')).toEqual({ name: 'not_found' });
    expect(parseHashRoute('#/competences/1.5')).toEqual({ name: 'not_found' });
    expect(() => competenceHash(0)).toThrow();
    expect(() => competenceHash(1.5)).toThrow();
  });
});
