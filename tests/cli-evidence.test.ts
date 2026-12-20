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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-cli-ev-'));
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

describe('CLI plan/pack', () => {
  it('plan --json и pack --out работают на фикстурах', () => {
    const dir = makeTempDir();
    const imported = runCli(['task', 'import', '--file', fixture], dir);
    expect(imported.status, imported.stderr).toBe(0);

    const plan = runCli(['plan', '8375', 'AB#1001', '--json'], dir);
    expect(plan.status, plan.stderr).toBe(0);
    const parsedPlan = JSON.parse(plan.stdout) as { items: unknown[]; actions: unknown[] };
    expect(parsedPlan.items).toHaveLength(5);
    expect(parsedPlan.actions.length).toBeGreaterThan(0);

    const outPath = path.join(dir, 'packs', '8375-AB1001.md');
    const pack = runCli(['pack', '8375', 'AB#1001', '--out', outPath], dir);
    expect(pack.status, pack.stderr).toBe(0);
    expect(fs.existsSync(outPath)).toBe(true);
    const md = fs.readFileSync(outPath, 'utf8');
    expect(md).toContain('# Пакет доказательств');
    expect(md).toContain('## Ссылки');
    expect(md).toContain('## Комментарий к защите');

    const packText = runCli(['pack', '8375', 'AB#1001'], dir);
    expect(packText.status, packText.stderr).toBe(0);
    expect(packText.stdout).toContain('## Чек-лист');
  });

  it('даёт понятную ошибку на отсутствующую задачу или компетенцию', () => {
    const dir = makeTempDir();
    runCli(['task', 'import', '--file', fixture], dir);
    const missingTask = runCli(['plan', '8375', 'AB#MISSING'], dir);
    expect(missingTask.status).not.toBe(0);
    expect(missingTask.stderr).toContain('не найдена');
    const missingCompetence = runCli(['pack', '999999', 'AB#1001'], dir);
    expect(missingCompetence.status).not.toBe(0);
    expect(missingCompetence.stderr).toContain('отсутствует');
  });
});
