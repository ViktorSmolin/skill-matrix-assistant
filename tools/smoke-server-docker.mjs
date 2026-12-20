import { spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectName = `sma-smoke-${process.pid}`;

function getFreePort() {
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

function runCompose(args, options = {}) {
  const result = spawnSync('docker', ['compose', ...args], {
    cwd: root,
    env: options.env ?? process.env,
    encoding: 'utf8',
    stdio: options.capture ? 'pipe' : 'inherit',
  });
  if (result.error) throw result.error;
  if (options.capture && result.status !== 0) {
    if (result.stdout) console.error(result.stdout.trim());
    if (result.stderr) console.error(result.stderr.trim());
  }
  if (result.status !== 0) {
    throw new Error(`docker compose ${args.join(' ')} завершился с кодом ${result.status}`);
  }
  return result;
}

function runDocker(args, env) {
  const result = spawnSync('docker', args, {
    cwd: root,
    env,
    encoding: 'utf8',
    stdio: 'pipe',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`docker ${args.join(' ')} завершился с кодом ${result.status}: ${result.stderr.trim()}`);
  }
  return result.stdout.trim();
}

function assertComposeConfig(config, expectedPort) {
  const service = config?.services?.api;
  if (!service) throw new Error('docker compose config: нет сервиса api');
  if (service.environment?.APP_DATA_DIR !== '/app/data' || String(service.environment?.PORT) !== '3000') {
    throw new Error('docker compose config: неверные APP_DATA_DIR/PORT');
  }
  const port = Array.isArray(service.ports) ? service.ports[0] : null;
  if (
    !port ||
    port.host_ip !== '127.0.0.1' ||
    String(port.target) !== '3000' ||
    String(port.published) !== String(expectedPort)
  ) {
    throw new Error('docker compose config: порт должен публиковаться только на 127.0.0.1');
  }
  const volume = Array.isArray(service.volumes)
    ? service.volumes.find((entry) => entry?.type === 'volume' && entry?.target === '/app/data')
    : null;
  if (!volume || !String(volume.source).endsWith('skill-matrix-data')) {
    throw new Error('docker compose config: нет named volume для /app/data');
  }
  if (!config.volumes || !('skill-matrix-data' in config.volumes)) {
    throw new Error('docker compose config: не объявлен volume skill-matrix-data');
  }
}

async function waitFor(url, expectedStatus, timeoutMs) {
  const startedAt = Date.now();
  let last = '';
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      const text = await response.text();
      last = `${response.status} ${text}`;
      if (response.status === expectedStatus) return;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Не дождались ${url} -> ${expectedStatus}; последний ответ: ${last}`);
}

async function fetchJson(url, init) {
  const response = await fetch(url, init);
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${url}: ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

async function main() {
  const port = await getFreePort();
  const env = {
    ...process.env,
    COMPOSE_PROJECT_NAME: projectName,
    HOST_PORT: String(port),
  };
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const configResult = runCompose(['config', '--format', 'json'], { capture: true, env });
    assertComposeConfig(JSON.parse(configResult.stdout), port);

    runCompose(['up', '-d', '--build'], { env });

    const uid = runCompose(['exec', '-T', 'api', 'id', '-u'], { capture: true, env }).stdout.trim();
    if (!uid || uid === '0') {
      throw new Error(`Контейнер запущен не под non-root пользователем: uid=${uid || '(пусто)'}`);
    }

    await waitFor(`${baseUrl}/health`, 200, 30000);

    runCompose(
      ['cp', path.join(root, 'tests', 'fixtures', 'profile.seed.json'), 'api:/app/data/profile.seed.json'],
      { env },
    );
    runCompose(
      ['cp', path.join(root, 'tests', 'fixtures', 'goal.seed.json'), 'api:/app/data/goal.seed.json'],
      { env },
    );

    await waitFor(`${baseUrl}/ready`, 200, 15000);
    const progress = await fetchJson(`${baseUrl}/api/progress`);
    if (progress.targetLevel !== 'Middle+') {
      throw new Error(`Неожиданный targetLevel: ${String(progress.targetLevel)}`);
    }

    const imported = await fetchJson(`${baseUrl}/api/tasks/import`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify([
        {
          taskId: 'SMOKE#1',
          project: 'Smoke',
          projectType: 'work',
          title: 'Проверка сохранения в volume',
          description: 'Задача импортируется через API и переживает пересоздание контейнера.',
          acceptanceCriteria: [],
          artifacts: [],
        },
      ]),
    });
    if (imported.imported !== 1) {
      throw new Error(`Ожидался импорт 1 задачи, получено: ${JSON.stringify(imported)}`);
    }

    const beforeRestart = await fetchJson(`${baseUrl}/api/tasks`);
    if (!beforeRestart.items.some((task) => task.taskId === 'SMOKE#1')) {
      throw new Error('Импортированная задача не найдена в /api/tasks до перезапуска');
    }

    runCompose(['down'], { env });
    runCompose(['up', '-d'], { env });

    await waitFor(`${baseUrl}/health`, 200, 30000);
    await waitFor(`${baseUrl}/ready`, 200, 15000);
    const afterRestart = await fetchJson(`${baseUrl}/api/tasks`);
    if (!afterRestart.items.some((task) => task.taskId === 'SMOKE#1')) {
      throw new Error('Импортированная задача потерялась после пересоздания контейнера');
    }

    runCompose(['stop'], { env });
    const containerId = runCompose(['ps', '-aq', 'api'], { capture: true, env }).stdout.trim().split(/\s+/)[0];
    if (!containerId) throw new Error('Не найден контейнер api после docker compose stop');
    const exitCode = runDocker(['inspect', '--format', '{{.State.ExitCode}}', containerId], env);
    if (exitCode !== '0') {
      throw new Error(`Контейнер завершился по SIGTERM с кодом ${exitCode}`);
    }

    console.log('Docker smoke: OK');
  } finally {
    try {
      runCompose(['down', '-v', '--remove-orphans'], { env });
    } catch (error) {
      console.error(`Не удалось очистить compose: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    }
  }
}

main().catch((error) => {
  console.error(`Docker smoke FAILED: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
