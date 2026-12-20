import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = path.join(root, 'src', 'cli', 'index.ts');
const fixtures = path.join(root, 'tests', 'fixtures');
const matrixPath = path.join(root, 'matrix.seed.json');

function runCli(args: string[]) {
  return spawnSync(process.execPath, ['--import', 'tsx', cliPath, ...args], {
    cwd: root,
    env: {
      ...process.env,
      APP_DATA_DIR: fixtures,
      APP_MATRIX_PATH: matrixPath,
    },
    encoding: 'utf8',
  });
}

describe('CLI progress', () => {
  it('возвращает валидный JSON по контракту', () => {
    const res = runCli(['progress', '--json']);
    expect(res.status, res.stderr).toBe(0);
    const data = JSON.parse(res.stdout) as {
      approvedLevel: string;
      earnedLevel: string;
      nextLevel: string;
      targetLevel: string;
      categories: Array<{ id: number; score: number; targetThreshold: number }>;
      missing: { total: number; byStatus: { studying: number; not_started: number } };
      nextActions: Array<{ competenceId: number }>;
      alerts: string[];
    };
    expect(data.approvedLevel).toBe('Middle');
    expect(data.earnedLevel).toBe('НЕ ОПРЕДЕЛЕН');
    expect(data.nextLevel).toBe('Trainee');
    expect(data.targetLevel).toBe('Middle+');
    expect(data.categories.find((c) => c.id === 1)).toMatchObject({ score: 0, targetThreshold: 128 });
    expect(data.missing.total).toBe(87);
    expect(data.missing.byStatus).toEqual({ studying: 4, not_started: 83 });
    expect(data.nextActions.slice(0, 4).map((a) => a.competenceId)).toEqual([8375, 8374, 8377, 8379]);
    expect(Array.isArray(data.alerts)).toBe(true);
  });

  it('печатает читаемый дашборд на русском', () => {
    const res = runCli(['progress']);
    expect(res.status, res.stderr).toBe(0);
    expect(res.stdout).toContain('Утверждён: Middle');
    expect(res.stdout).toContain('Заработан: НЕ ОПРЕДЕЛЕН');
    expect(res.stdout).toContain('Следующий: Trainee');
    expect(res.stdout).toContain('Цель: Middle+');
    expect(res.stdout).toContain('Основные: 0 / 128');
    expect(res.stdout).toContain('Дополнительные: 0 / 42');
    expect(res.stdout).toContain('Эффективность: 7 / 15');
    expect(res.stdout).toContain('Осталось до Middle+: 87');
    const positions = ['8375', '8374', '8377', '8379'].map((id) => res.stdout.indexOf(id));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });
});
