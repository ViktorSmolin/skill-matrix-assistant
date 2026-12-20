import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = path.join(root, 'tests', 'fixtures');
const distEntry = path.join(root, 'dist', 'server', 'main.js');
const tempDirs: string[] = [];

function buildProject(): void {
  const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  execFileSync(process.execPath, [tsc, '-p', 'tsconfig.build.json'], {
    cwd: root,
    stdio: 'pipe',
  });
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function waitFor(url: string, expectedStatus: number, timeoutMs: number): Promise<string> {
  const startedAt = Date.now();
  let last = '';
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      const text = await response.text();
      last = `${response.status} ${text}`;
      if (response.status === expectedStatus) return text;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Не дождались ${url} -> ${expectedStatus}: ${last}`);
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('server main', () => {
  it('запускает собранный сервер, отвечает ready/progress и завершается', async () => {
    buildProject();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-main-'));
    tempDirs.push(dir);
    for (const name of ['profile.seed.json', 'goal.seed.json']) {
      fs.copyFileSync(path.join(fixtures, name), path.join(dir, name));
    }
    const port = await getFreePort();
    const child = spawn(process.execPath, [distEntry], {
      cwd: root,
      env: {
        ...process.env,
        HOST: '127.0.0.1',
        PORT: String(port),
        LOG_LEVEL: 'silent',
        APP_DATA_DIR: dir,
        APP_NOW: '2026-12-19T00:00:00.000Z',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    try {
      const ready = JSON.parse(await waitFor(`http://127.0.0.1:${port}/ready`, 200, 15000)) as {
        status: string;
      };
      expect(ready.status).toBe('ready');
      const progress = JSON.parse(
        await waitFor(`http://127.0.0.1:${port}/api/progress`, 200, 15000),
      ) as { targetLevel: string };
      expect(progress.targetLevel).toBe('Middle+');

      child.kill('SIGTERM');
      const { code } = await new Promise<{ code: number | null }>((resolve, reject) => {
        const timer = setTimeout(() => {
          child.kill('SIGKILL');
          reject(new Error('Процесс не завершился после SIGTERM'));
        }, 8000);
        child.once('exit', (exitCode) => {
          clearTimeout(timer);
          resolve({ code: exitCode });
        });
      });
      if (process.platform !== 'win32') {
        expect(code).toBe(0);
      }
      expect(stderr).not.toContain('Ошибка');
    } finally {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
  }, 30000);
});
