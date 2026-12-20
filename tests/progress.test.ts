import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadMatrixSeed } from '../src/core/matrix/index.js';
import {
  calculateProgress,
  loadGoalSeed,
  loadProfileSeed,
} from '../src/core/profile/index.js';
import type { ProfileSeed } from '../src/core/shared/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = path.join(root, 'tests', 'fixtures');
const matrix = loadMatrixSeed(path.join(root, 'matrix.seed.json'));
const profile = loadProfileSeed(fixtures);
const goal = loadGoalSeed(fixtures);

describe('calculateProgress', () => {
  it('считает текущий прогресс до Middle+', () => {
    const snapshot = calculateProgress(matrix, profile, goal);
    expect(snapshot.approvedLevel).toBe('Middle');
    expect(snapshot.earnedLevel).toBe('НЕ ОПРЕДЕЛЕН');
    expect(snapshot.nextLevel).toBe('Trainee');
    expect(snapshot.targetLevel).toBe('Middle+');

    const main = snapshot.categories.find((c) => c.id === 1)!;
    expect(main).toMatchObject({ score: 0, targetThreshold: 128, missing: 63 });
    const additional = snapshot.categories.find((c) => c.id === 2)!;
    expect(additional).toMatchObject({ score: 0, targetThreshold: 42, missing: 17 });
    const efficiency = snapshot.categories.find((c) => c.id === 3)!;
    expect(efficiency).toMatchObject({ score: 7, targetThreshold: 15, missing: 7 });
    const leadership = snapshot.categories.find((c) => c.id === 4)!;
    expect(leadership.affectsLevel).toBe(false);
    expect(snapshot.studying.map((c) => c.competenceId)).toEqual([8375, 8374, 8377, 8379]);
    expect(snapshot.studying[0]?.name).toContain('Spec-driven');
    expect(snapshot.confirmed).toHaveLength(4);
  });

  it('считает остаток, кластеры, статусы и предупреждения', () => {
    const snapshot = calculateProgress(matrix, profile, goal);
    expect(snapshot.missing.total).toBe(87);
    expect(snapshot.missing.byCategory).toEqual({
      Основные: 63,
      Дополнительные: 17,
      Эффективность: 7,
    });
    expect(snapshot.missing.byStatus).toEqual({ studying: 4, not_started: 83 });
    expect(snapshot.missing.byCluster).toContainEqual({
      cluster: 'AI Engineering',
      total: 11,
      studying: 4,
      notStarted: 7,
    });
    expect(snapshot.alerts.length).toBeGreaterThan(0);
    expect(snapshot.alerts[0]).toContain('Утверждённый уровень Middle');
  });

  it('ставит AI-компетенции на изучении первыми, затем гейт Trainee', () => {
    const snapshot = calculateProgress(matrix, profile, goal);
    expect(snapshot.nextActions.slice(0, 4).map((a) => a.competenceId)).toEqual([
      8375, 8374, 8377, 8379,
    ]);
    expect(snapshot.nextActions.slice(0, 4).every((a) => a.priority === 'AI_ENGINEERING_FIRST')).toBe(true);
    const traineeGate = snapshot.nextActions.filter((a) => a.priority === 'TRAINEE_GATE');
    const gateIds = traineeGate.map((a) => a.competenceId).sort((a, b) => a - b);
    for (const mainId of [8326, 8328, 8330, 8333, 8338, 8349, 8371]) {
      expect(gateIds).toContain(mainId);
    }
    // Для порога Trainee нужны также 7 неподтверждённых компетенций Эффективности (порог 15)
    expect(traineeGate).toHaveLength(14);
  });

  it('поднимает earnedLevel, когда все влияющие категории достигают порога Trainee', () => {
    const traineeMain = matrix.competencies
      .filter(
        (c) =>
          c.categoryId === 1 &&
          c.isActual !== false &&
          c.levels.some((l) => l.level === 'Trainee'),
      )
      .map((c) => ({ competenceId: c.id }));
    const efficiency = matrix.competencies
      .filter(
        (c) =>
          c.categoryId === 3 &&
          c.isActual !== false &&
          c.levels.some((l) => l.level === 'Trainee'),
      )
      .map((c) => ({ competenceId: c.id }));
    const synthetic: ProfileSeed = {
      ...profile,
      confirmed: [...traineeMain, ...efficiency],
    };
    const snapshot = calculateProgress(matrix, synthetic, goal);
    expect(snapshot.earnedLevel).toBe('Trainee');
    expect(snapshot.nextLevel).toBe('Junior');
  });
});
