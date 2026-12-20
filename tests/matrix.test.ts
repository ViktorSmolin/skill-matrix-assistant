import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { getCompetencesByCategory, getThreshold, loadMatrixSeed } from '../src/core/matrix/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const matrix = loadMatrixSeed(path.join(root, 'matrix.seed.json'));

describe('matrix seed', () => {
  it('содержит 101 актуальную компетенцию', () => {
    const actual = matrix.competencies.filter((c) => c.isActual !== false);
    expect(actual).toHaveLength(101);
  });

  it('пороги совпадают с текущей матрицей (эталон из spec_levels)', () => {
    const expected: Record<number, Record<string, number>> = {
      1: { Trainee: 7, Junior: 25, 'Junior+': 47, Middle: 91, 'Middle+': 128, Senior: 140 },
      2: { Trainee: 0, Junior: 3, 'Junior+': 15, Middle: 26, 'Middle+': 42, Senior: 42 },
      3: { Trainee: 15, Junior: 15, 'Junior+': 15, Middle: 15, 'Middle+': 15, Senior: 15 },
      4: { Trainee: 20, Junior: 20, 'Junior+': 20, Middle: 20, 'Middle+': 20, Senior: 20 },
    };
    for (const [categoryId, levels] of Object.entries(expected)) {
      for (const [level, score] of Object.entries(levels)) {
        expect(getThreshold(matrix, Number(categoryId), level as never)).toBe(score);
      }
    }
  });

  it('категория «Основные» содержит актуальные компетенции', () => {
    const main = getCompetencesByCategory(matrix, 1);
    expect(main.length).toBeGreaterThan(0);
    expect(main.some((c) => c.id === 8375)).toBe(true);
  });
});
