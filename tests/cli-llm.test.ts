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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-cli-llm-'));
  tempDirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function runCli(args: string[], dataDir: string) {
  const env: NodeJS.ProcessEnv = { ...process.env, APP_DATA_DIR: dataDir, APP_CRITERIA_PATH: criteriaPath };
  delete env.LLM_BASE_URL;
  delete env.LLM_MODEL;
  delete env.LLM_API_KEY;
  delete env.LLM_PROVIDER;
  return spawnSync(process.execPath, ['--import', 'tsx', cliPath, ...args], {
    cwd: root,
    env,
    encoding: 'utf8',
  });
}

describe('CLI match --llm', () => {
  it('без настроенной LLM завершается ошибкой «LLM недоступна»', () => {
    const dir = makeTempDir();
    expect(runCli(['task', 'import', '--file', fixture], dir).status).toBe(0);
    const res = runCli(['match', 'task', 'AB#1001', '--llm', '--json'], dir);
    expect(res.status).not.toBe(0);
    expect(res.stderr).toContain('LLM недоступна');
  });

  it('обычный match без --llm продолжает работать', () => {
    const dir = makeTempDir();
    expect(runCli(['task', 'import', '--file', fixture], dir).status).toBe(0);
    const res = runCli(['match', 'task', 'AB#1001', '--json'], dir);
    expect(res.status, res.stderr).toBe(0);
    const matches = JSON.parse(res.stdout) as Array<{ competenceId: number }>;
    expect(matches.some((m) => m.competenceId === 8375)).toBe(true);
  });
});
