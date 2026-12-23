import { describe, expect, it } from 'vitest';
import {
  competencePath,
  humanDescriptionPath,
  materialsSearchPath,
  matrixCompetencesPath,
  packMarkdownPath,
  packPath,
  planPath,
  taskMatchesPath,
  taskPath,
} from '../api/urls';

describe('api urls', () => {
  it('кодирует taskId с # во всех строителях путей', () => {
    const expectedTask = '/api/tasks/AB%231001';
    const paths = [
      taskPath('AB#1001'),
      taskMatchesPath('AB#1001'),
      planPath('AB#1001', 8375),
      packPath('AB#1001', 8375),
      packMarkdownPath('AB#1001', 8375),
    ];

    for (const path of paths) {
      expect(path).toContain('AB%231001');
      expect(path).not.toContain('AB#1001');
      expect(path).not.toContain('#');
    }

    expect(taskPath('AB#1001')).toBe(expectedTask);
    expect(taskMatchesPath('AB#1001')).toBe(`${expectedTask}/matches`);
    expect(planPath('AB#1001', 8375)).toBe(`${expectedTask}/competences/8375/plan`);
    expect(packPath('AB#1001', 8375)).toBe(`${expectedTask}/competences/8375/pack`);
    expect(packMarkdownPath('AB#1001', 8375)).toBe(
      `${expectedTask}/competences/8375/pack?format=markdown`,
    );
  });

  it('строит путь карточки компетенции и отклоняет некорректный id', () => {
    expect(matrixCompetencesPath()).toBe('/api/competences');
    expect(competencePath(8375)).toBe('/api/competences/8375');
    expect(materialsSearchPath(8375)).toBe('/api/competences/8375/materials/search');
    expect(humanDescriptionPath(8375)).toBe('/api/competences/8375/description/humanize');
    expect(() => humanDescriptionPath(0)).toThrow();
    expect(() => materialsSearchPath(0)).toThrow();
    expect(() => competencePath(0)).toThrow();
    expect(() => competencePath(-5)).toThrow();
    expect(() => competencePath(1.5)).toThrow();
  });

  it('отклоняет некорректный id компетенции', () => {
    expect(() => planPath('AB#1001', 0)).toThrow();
    expect(() => packPath('AB#1001', -5)).toThrow();
    expect(() => packMarkdownPath('AB#1001', 1.5)).toThrow();
  });
});
