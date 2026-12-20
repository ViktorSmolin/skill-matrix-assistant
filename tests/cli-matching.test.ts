import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = path.join(root, 'src', 'cli', 'index.ts');
const fixture = path.join(root, 'tests', 'fixtures', 'tasks.seed.json');
const criteriaPath = path.join(root, 'criteria.seed.json');
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-cli-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function runCli(args: string[], dataDir: string) {
  return spawnSync(process.execPath, ['--import', 'tsx', cliPath, ...args], {
    cwd: root,
    env: { ...process.env, APP_DATA_DIR: dataDir, APP_CRITERIA_PATH: criteriaPath },
    encoding: 'utf8',
  });
}

describe('CLI task/match', () => {
  it('импортирует, показывает список и матчит в обе стороны', () => {
    const dir = makeTempDir();
    const imported = runCli(['task', 'import', '--file', fixture], dir);
    expect(imported.status, imported.stderr).toBe(0);
    expect(imported.stdout).toContain('Импортировано: 2');
    expect(imported.stdout).toContain('отклонено: 1');

    const listed = runCli(['task', 'list'], dir);
    expect(listed.status, listed.stderr).toBe(0);
    expect(listed.stdout).toContain('AB#1001');
    expect(listed.stdout).not.toContain('PET#1');

    const forward = runCli(['match', 'task', 'AB#1001', '--json'], dir);
    expect(forward.status, forward.stderr).toBe(0);
    const matches = JSON.parse(forward.stdout) as Array<{ competenceId: number; verdict: string }>;
    expect(matches.some((m) => m.competenceId === 8375 && m.verdict === 'needs_evidence')).toBe(true);

    const reverse = runCli(['match', 'competence', '8375', '--json'], dir);
    expect(reverse.status, reverse.stderr).toBe(0);
    const tasks = JSON.parse(reverse.stdout) as Array<{ taskId: string }>;
    expect(tasks.some((t) => t.taskId === 'AB#1001')).toBe(true);
    expect(tasks.some((t) => t.taskId === 'AB#1002')).toBe(true);
    expect(tasks.some((t) => t.taskId === 'PET#1')).toBe(false);
  });

  it('даёт понятную ошибку на отсутствующую задачу', () => {
    const dir = makeTempDir();
    runCli(['task', 'import', '--file', fixture], dir);
    const res = runCli(['match', 'task', 'AB#MISSING'], dir);
    expect(res.status).not.toBe(0);
    expect(res.stderr).toContain('не найдена');
  });
});
