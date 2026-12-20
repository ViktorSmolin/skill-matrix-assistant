import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = path.join(root, 'src', 'cli', 'index.ts');
const criteriaPath = path.join(root, 'criteria.seed.json');
const resourcesPath = path.join(root, 'resources.seed.json');

function runCli(args: string[]) {
  return spawnSync(process.execPath, ['--import', 'tsx', cliPath, ...args], {
    cwd: root,
    env: { ...process.env, APP_CRITERIA_PATH: criteriaPath, APP_RESOURCES_PATH: resourcesPath, APP_NOW: '2026-12-19T00:00:00.000Z' },
    encoding: 'utf8',
  });
}

describe('CLI study', () => {
  it('study 8375 --json возвращает валидный StudyPlan с ресурсами', () => {
    const res = runCli(['study', '8375', '--json']);
    expect(res.status, res.stderr).toBe(0);
    const plan = JSON.parse(res.stdout) as {
      concepts: string[];
      resources: unknown[];
      practice: { action: string };
      status: string;
    };
    expect(plan.concepts.length).toBeGreaterThanOrEqual(4);
    expect(plan.resources.length).toBeGreaterThanOrEqual(2);
    expect(plan.practice.action.length).toBeGreaterThan(10);
    expect(plan.status).toBe('planned');
  });

  it('study 8375 печатает текстовые секции', () => {
    const res = runCli(['study', '8375']);
    expect(res.status, res.stderr).toBe(0);
    expect(res.stdout).toContain('## Понятия');
    expect(res.stdout).toContain('## Материалы');
    expect(res.stdout).toContain('## Практика');
    expect(res.stdout).toContain('## Самопроверка');
  });

  it('study с неизвестной компетенцией даёт ошибку', () => {
    const res = runCli(['study', '999999']);
    expect(res.status).not.toBe(0);
    expect(res.stderr).toContain('отсутствует');
  });
});
