import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { DeepSeekHarnessError, type DeepSeekHarnessService } from '../src/core/deepseekHarness/index.js';
import type { HumanDescriptionService } from '../src/core/humanDescription/index.js';
import { createApp, type ServerConfig } from '../src/server/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = path.join(root, 'tests', 'fixtures');
const baseMatrixPath = path.join(root, 'matrix.seed.json');
const baseCriteriaPath = path.join(root, 'criteria.seed.json');
const baseResourcesPath = path.join(root, 'resources.seed.json');

const tempDirs: string[] = [];
const apps: FastifyInstance[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-server-'));
  tempDirs.push(dir);
  return dir;
}

function copyFixtures(dir: string, names: string[] = ['profile.seed.json', 'goal.seed.json']): void {
  for (const name of names) {
    fs.copyFileSync(path.join(fixtures, name), path.join(dir, name));
  }
}

function makeConfig(dataDir: string, overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    host: '127.0.0.1',
    port: 3000,
    logLevel: 'silent',
    dataDir,
    matrixPath: baseMatrixPath,
    criteriaPath: baseCriteriaPath,
    resourcesPath: baseResourcesPath,
    skillMatrixApiUrl: 'http://127.0.0.1:1/api',
    now: '2026-12-19T00:00:00.000Z',
    ...overrides,
  };
}

function makeApp(config: ServerConfig): FastifyInstance {
  const app = createApp(config, { logger: false });
  apps.push(app);
  return app;
}

function errorCode(body: string): string {
  return (JSON.parse(body) as { error: { code: string } }).error.code;
}

function collectStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(collectStrings);
  return [];
}

function responseText(body: string): string {
  return collectStrings(JSON.parse(body)).join('\n');
}

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('server health and readiness', () => {
  it('health не читает данные, ready честно проверяет готовность', async () => {
    const dir = makeTempDir();
    const app = makeApp(makeConfig(dir));

    const health = await app.inject({ method: 'GET', url: '/health' });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toEqual({ status: 'ok' });

    const notReady = await app.inject({ method: 'GET', url: '/ready' });
    expect(notReady.statusCode).toBe(503);
    const body = notReady.json() as { status: string; failed: string[]; checks: Record<string, string> };
    expect(body.status).toBe('not_ready');
    expect(body.failed).toEqual(expect.arrayContaining(['profile', 'goal']));
    expect(body.checks.matrix).toBe('ok');
    expect(body.checks.criteria).toBe('ok');
    expect(body.checks.resources).toBe('ok');
    expect(body.checks.dataDir).toBe('ok');
    expect(responseText(notReady.body)).not.toContain('stack');
    expect(responseText(notReady.body)).not.toContain(dir);

    copyFixtures(dir);
    const ready = await app.inject({ method: 'GET', url: '/ready' });
    expect(ready.statusCode).toBe(200);
    expect(ready.json()).toMatchObject({ status: 'ready' });
    expect((ready.json() as { checks: Record<string, string> }).checks.profile).toBe('ok');
  });

  it('ready перечисляет failed для отсутствующего/некаталогового dataDir и битых tasks', async () => {
    const missingDir = path.join(makeTempDir(), 'missing');
    const appMissing = makeApp(makeConfig(missingDir));
    const missing = await appMissing.inject({ method: 'GET', url: '/ready' });
    expect(missing.statusCode).toBe(503);
    expect((missing.json() as { failed: string[] }).failed).toEqual(
      expect.arrayContaining(['dataDir', 'profile', 'goal']),
    );

    const parent = makeTempDir();
    const fileDir = path.join(parent, 'not-a-dir');
    fs.writeFileSync(fileDir, 'x');
    const appFile = makeApp(makeConfig(fileDir));
    const notDir = await appFile.inject({ method: 'GET', url: '/ready' });
    expect(notDir.statusCode).toBe(503);
    expect((notDir.json() as { failed: string[] }).failed).toContain('dataDir');

    const corruptDir = makeTempDir();
    copyFixtures(corruptDir);
    fs.writeFileSync(path.join(corruptDir, 'tasks.seed.json'), '{bad');
    const appCorrupt = makeApp(makeConfig(corruptDir));
    const corrupt = await appCorrupt.inject({ method: 'GET', url: '/ready' });
    expect(corrupt.statusCode).toBe(503);
    expect((corrupt.json() as { failed: string[] }).failed).toContain('tasks');
  });

  it.each([
    { overrides: { matrixPath: 'missing-matrix.json' }, check: 'matrix' },
    { overrides: { criteriaPath: 'missing-criteria.json' }, check: 'criteria' },
    { overrides: { resourcesPath: 'missing-resources.json' }, check: 'resources' },
  ])('ready сообщает failed для отсутствующего $check', async ({ overrides, check }) => {
    const dir = makeTempDir();
    copyFixtures(dir);
    const config = makeConfig(dir, overrides as Partial<ServerConfig>);
    for (const key of ['matrixPath', 'criteriaPath', 'resourcesPath'] as const) {
      const value = config[key];
      if (value && !path.isAbsolute(value)) {
        (config as unknown as Record<string, string>)[key] = path.join(dir, value);
      }
    }
    const app = makeApp(config);
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(503);
    expect((res.json() as { failed: string[] }).failed).toEqual([check]);
    expect(responseText(res.body)).not.toContain(dir);
  });
});

describe('server progress and criteria', () => {
  it('отдаёт прогресс, список и карточку критериев', async () => {
    const dir = makeTempDir();
    copyFixtures(dir);
    const app = makeApp(makeConfig(dir));

    const progress = await app.inject({ method: 'GET', url: '/api/progress' });
    expect(progress.statusCode).toBe(200);
    const snapshot = progress.json() as { targetLevel: string; missing: { total: number } };
    expect(snapshot.targetLevel).toBe('Middle+');
    expect(snapshot.missing.total).toBeGreaterThan(0);

    const list = await app.inject({ method: 'GET', url: '/api/criteria' });
    expect(list.statusCode).toBe(200);
    const listBody = list.json() as { criteriaVersion: string; items: unknown[] };
    expect(listBody.items).toHaveLength(18);
    expect(listBody.criteriaVersion).toContain('criteria.seed.json@');

    const card = await app.inject({ method: 'GET', url: '/api/criteria/8375' });
    expect(card.statusCode).toBe(200);
    expect((card.json() as { id: number }).id).toBe(8375);

    const badId = await app.inject({ method: 'GET', url: '/api/criteria/abc' });
    expect(badId.statusCode).toBe(400);
    expect(errorCode(badId.body)).toBe('BAD_REQUEST');

    const missing = await app.inject({ method: 'GET', url: '/api/criteria/999999' });
    expect(missing.statusCode).toBe(404);
    expect(errorCode(missing.body)).toBe('NOT_FOUND');
  });
});

describe('server competence detail', () => {
  it('отдаёт полный список компетенций матрицы', async () => {
    const dir = makeTempDir();
    copyFixtures(dir);
    const app = makeApp(makeConfig(dir));

    const response = await app.inject({ method: 'GET', url: '/api/competences' });
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      items: Array<{ id: number; name: string; category: string; cluster: string }>;
      total: number;
      version: string;
    };
    expect(body.total).toBe(101);
    expect(body.items).toHaveLength(101);
    expect(body.items.find((item) => item.id === 538)).toMatchObject({
      name: 'Эффективность выполнения поставленных задач',
      category: 'Эффективность',
      cluster: 'Эффективность',
    });
    expect(body.items.find((item) => item.id === 8375)).toMatchObject({
      category: 'Основные',
      cluster: 'AI Engineering',
    });
    expect(typeof body.version).toBe('string');
  });

  it('отдаёт агрегированную карточку компетенции, 404 и 400 для id', async () => {
    const dir = makeTempDir();
    copyFixtures(dir);
    const app = makeApp(makeConfig(dir));

    const detail = await app.inject({ method: 'GET', url: '/api/competences/8375' });
    expect(detail.statusCode).toBe(200);
    expect(detail.json()).toMatchObject({
      id: 8375,
      name: 'Spec-driven development: исполнение спецификации',
      usefulResources: null,
      approver: 'ТОКАРЕНКО ПАВЕЛ ВЛАДИМИРОВИЧ',
      requirements: {
        threshold: expect.stringContaining('100%'),
        evidencePackage: expect.any(Array),
        taskChecklist: expect.any(Array),
      },
      studyPlan: {
        competenceId: 8375,
        resources: [],
        selfCheck: expect.any(Array),
      },
    });
    expect((detail.json() as { studyPlan: { resources: unknown[] } }).studyPlan.resources).toEqual([]);
    expect((detail.json() as { requirements: unknown }).requirements).not.toHaveProperty('questionsForApprover');

    const missing = await app.inject({ method: 'GET', url: '/api/competences/999999' });
    expect(missing.statusCode).toBe(404);
    expect(errorCode(missing.body)).toBe('NOT_FOUND');

    const badId = await app.inject({ method: 'GET', url: '/api/competences/abc' });
    expect(badId.statusCode).toBe(400);
    expect(errorCode(badId.body)).toBe('BAD_REQUEST');

    const study = await app.inject({ method: 'GET', url: '/api/competences/8375/study' });
    expect(study.statusCode).toBe(200);

    const appWithoutResources = makeApp(
      makeConfig(dir, { resourcesPath: path.join(dir, 'missing-resources.json') }),
    );
    const matrixOnly = await appWithoutResources.inject({ method: 'GET', url: '/api/competences/538' });
    expect(matrixOnly.statusCode).toBe(200);
    expect(matrixOnly.json()).toMatchObject({
      id: 538,
      requirements: null,
      approver: null,
      studyPlan: null,
    });

    const appExpired = makeApp(makeConfig(dir, { now: '2030-01-01T00:00:00.000Z' }));
    const expired = await appExpired.inject({ method: 'GET', url: '/api/competences/8375' });
    expect(expired.statusCode).toBe(200);
    expect((expired.json() as { studyPlan: { resources: unknown[] } }).studyPlan.resources).toEqual([]);
  });
});

describe('server human description', () => {
  it('перерабатывает описание, отдаёт кэш-флаг и обрабатывает 400/404/503', async () => {
    const dir = makeTempDir();
    copyFixtures(dir);
    const seen: Array<{ competenceId: number; description: string; name: string }> = [];
    const fakeService: HumanDescriptionService = {
      async humanize(input) {
        seen.push({
          competenceId: input.competenceId,
          description: input.description ?? '',
          name: input.name,
        });
        return {
          humanDescription: 'Нужно показать спецификацию и проверку критериев на рабочей задаче.',
          cached: false,
          generatedAt: '2026-12-23T12:00:00.000Z',
        };
      },
    };
    const app = createApp(makeConfig(dir), { logger: false, humanDescriptionService: fakeService });
    apps.push(app);

    const response = await app.inject({
      method: 'POST',
      url: '/api/competences/8375/description/humanize',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      humanDescription: 'Нужно показать спецификацию и проверку критериев на рабочей задаче.',
      cached: false,
      generatedAt: '2026-12-23T12:00:00.000Z',
    });
    expect(seen).toEqual([
      {
        competenceId: 8375,
        description: expect.stringContaining('структурированную спецификацию'),
        name: expect.stringContaining('Spec-driven development'),
      },
    ]);

    const missing = await app.inject({
      method: 'POST',
      url: '/api/competences/999999/description/humanize',
    });
    expect(missing.statusCode).toBe(404);
    expect(errorCode(missing.body)).toBe('NOT_FOUND');

    const badId = await app.inject({
      method: 'POST',
      url: '/api/competences/abc/description/humanize',
    });
    expect(badId.statusCode).toBe(400);
    expect(errorCode(badId.body)).toBe('BAD_REQUEST');

    const matrix = JSON.parse(fs.readFileSync(baseMatrixPath, 'utf8')) as {
      competencies: Array<{ id: number; description: string | null }>;
    };
    const emptyCompetence = matrix.competencies.find((item) => item.id === 8375);
    expect(emptyCompetence).toBeDefined();
    emptyCompetence!.description = null;
    const emptyMatrixPath = path.join(dir, 'matrix-empty-description.json');
    fs.writeFileSync(emptyMatrixPath, JSON.stringify(matrix, null, 2), 'utf8');
    const emptyApp = createApp(makeConfig(dir, { matrixPath: emptyMatrixPath }), {
      logger: false,
      humanDescriptionService: fakeService,
    });
    apps.push(emptyApp);
    const empty = await emptyApp.inject({
      method: 'POST',
      url: '/api/competences/8375/description/humanize',
    });
    expect(empty.statusCode).toBe(400);
    expect(errorCode(empty.body)).toBe('BAD_REQUEST');

    const failingApp = createApp(makeConfig(dir), {
      logger: false,
      humanDescriptionService: {
        async humanize() {
          throw new DeepSeekHarnessError(
            'DeepSeek Harness недоступна: нет DEEPSEEK_API_KEY.',
            'HARNESS_UNAVAILABLE',
            503,
          );
        },
      },
    });
    apps.push(failingApp);
    const failed = await failingApp.inject({
      method: 'POST',
      url: '/api/competences/8375/description/humanize',
    });
    expect(failed.statusCode).toBe(503);
    expect(errorCode(failed.body)).toBe('HARNESS_UNAVAILABLE');

    for (const [code, status, statusCode] of [
      ['INVALID_RESPONSE', 502, 502],
      ['HARNESS_TIMEOUT', 504, 504],
    ] as const) {
      const errorApp = createApp(makeConfig(dir), {
        logger: false,
        humanDescriptionService: {
          async humanize() {
            throw new DeepSeekHarnessError(`ошибка ${code}`, code, status);
          },
        },
      });
      apps.push(errorApp);
      const errorResponse = await errorApp.inject({
        method: 'POST',
        url: '/api/competences/8375/description/humanize',
      });
      expect(errorResponse.statusCode).toBe(statusCode);
      expect(errorCode(errorResponse.body)).toBe(code);
    }
  });
});

describe('server competence materials search', () => {
  it('передаёт контекст компетенции в сервис и возвращает материалы или 503', async () => {
    const dir = makeTempDir();
    copyFixtures(dir);
    const seen: Array<{ competenceId: number; name: string; hasRequirements: boolean }> = [];
    const fakeService: DeepSeekHarnessService = {
      async searchMaterials(input) {
        seen.push({
          competenceId: input.competenceId,
          name: input.name,
          hasRequirements: input.requirements !== null,
        });
        return {
          sessionId: 'session-1',
          materials: [
            {
              title: 'React Learn',
              url: 'https://react.dev/learn',
              source: 'react.dev',
              snippet: 'Учебник',
              reason: 'Официальный материал',
            },
          ],
        };
      },
    };
    const app = createApp(makeConfig(dir), { logger: false, materialSearchService: fakeService });
    apps.push(app);

    const response = await app.inject({
      method: 'POST',
      url: '/api/competences/8375/materials/search',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      sessionId: 'session-1',
      materials: [
        {
          title: 'React Learn',
          url: 'https://react.dev/learn',
          source: 'react.dev',
          snippet: 'Учебник',
          reason: 'Официальный материал',
        },
      ],
    });
    expect(seen).toEqual([{ competenceId: 8375, name: expect.stringContaining('Spec-driven'), hasRequirements: true }]);

    const fallback = await app.inject({
      method: 'POST',
      url: '/api/competences/538/materials/search',
    });
    expect(fallback.statusCode).toBe(200);
    expect(seen[1]).toEqual({ competenceId: 538, name: expect.any(String), hasRequirements: false });

    const missing = await app.inject({
      method: 'POST',
      url: '/api/competences/999999/materials/search',
    });
    expect(missing.statusCode).toBe(404);
    expect(errorCode(missing.body)).toBe('NOT_FOUND');

    const badId = await app.inject({
      method: 'POST',
      url: '/api/competences/abc/materials/search',
    });
    expect(badId.statusCode).toBe(400);
    expect(errorCode(badId.body)).toBe('BAD_REQUEST');

    const failingApp = createApp(makeConfig(dir), {
      logger: false,
      materialSearchService: {
        async searchMaterials() {
          throw new DeepSeekHarnessError(
            'DeepSeek Harness недоступна: нет DEEPSEEK_API_KEY.',
            'HARNESS_UNAVAILABLE',
            503,
          );
        },
      },
    });
    apps.push(failingApp);
    const failed = await failingApp.inject({
      method: 'POST',
      url: '/api/competences/8375/materials/search',
    });
    expect(failed.statusCode).toBe(503);
    expect(errorCode(failed.body)).toBe('HARNESS_UNAVAILABLE');
  });
});

describe('server tasks', () => {
  it('импортирует и отдаёт только рабочие задачи, маскирует секреты', async () => {
    const dir = makeTempDir();
    const app = makeApp(makeConfig(dir));
    const fixtureTasks = JSON.parse(
      fs.readFileSync(path.join(fixtures, 'tasks.seed.json'), 'utf8'),
    ) as unknown;

    const imported = await app.inject({
      method: 'POST',
      url: '/api/tasks/import',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify(fixtureTasks),
    });
    expect(imported.statusCode).toBe(200);
    const summary = imported.json() as {
      imported: number;
      rejected: number;
      rejectedTasks: Array<{ taskId?: string }>;
    };
    expect(summary.imported).toBe(2);
    expect(summary.rejected).toBe(1);
    expect(summary.rejectedTasks[0]?.taskId).toBe('PET#1');

    const list = await app.inject({ method: 'GET', url: '/api/tasks' });
    expect(list.statusCode).toBe(200);
    const items = (list.json() as { items: Array<{ taskId: string }> }).items;
    expect(items.map((item) => item.taskId)).toEqual(expect.arrayContaining(['AB#1001', 'AB#1002']));
    expect(items.some((item) => item.taskId === 'PET#1')).toBe(false);

    const detail = await app.inject({ method: 'GET', url: '/api/tasks/AB%231001' });
    expect(detail.statusCode).toBe(200);
    expect((detail.json() as { taskId: string }).taskId).toBe('AB#1001');

    const pet = await app.inject({ method: 'GET', url: '/api/tasks/PET%231' });
    expect(pet.statusCode).toBe(404);
    expect(errorCode(pet.body)).toBe('NOT_FOUND');

    const missing = await app.inject({ method: 'GET', url: '/api/tasks/AB%23MISSING' });
    expect(missing.statusCode).toBe(404);

    const secret = await app.inject({
      method: 'POST',
      url: '/api/tasks/import',
      payload: [
        {
          taskId: 'AB#2001',
          project: 'Рабочий проект',
          projectType: 'work',
          title: 'Секретная задача',
          description: 'password=supersecret',
          acceptanceCriteria: [],
          artifacts: [],
        },
      ],
    });
    expect(secret.statusCode).toBe(200);

    const secretDetail = await app.inject({ method: 'GET', url: '/api/tasks/AB%232001' });
    const secretBody = secretDetail.json() as {
      description: string;
      qualityFlags: { secretsDetected: boolean };
    };
    expect(secretBody.description).not.toContain('supersecret');
    expect(secretBody.description).toContain('***');
    expect(secretBody.qualityFlags.secretsDetected).toBe(true);
    expect(fs.readFileSync(path.join(dir, 'tasks.seed.json'), 'utf8')).not.toContain('supersecret');
  });

  it('маскирует секреты в project, source и отклонённых задачах', async () => {
    const dir = makeTempDir();
    const app = makeApp(makeConfig(dir));

    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks/import',
      payload: [
        {
          taskId: 'AB#3001',
          source: 'token=srcsecret',
          project: 'project password=projsecret',
          projectType: 'work',
          title: 'Секрет в полях',
          description: 'ok',
          acceptanceCriteria: [],
          artifacts: [],
        },
        {
          taskId: 'PET#password=petsecret',
          project: 'P',
          projectType: 'pet token=petsrc',
          title: 'Pet',
          description: 'no',
        },
      ],
    });
    expect(res.statusCode).toBe(200);
    const summary = res.json() as {
      imported: number;
      rejected: number;
      rejectedTasks: Array<{ taskId?: string; reason: string }>;
    };
    expect(summary.imported).toBe(1);
    expect(summary.rejected).toBe(1);
    const rejectedText = JSON.stringify(summary.rejectedTasks);
    expect(rejectedText).not.toContain('petsecret');
    expect(rejectedText).not.toContain('petsrc');

    const detail = await app.inject({ method: 'GET', url: '/api/tasks/AB%233001' });
    expect(detail.statusCode).toBe(200);
    const task = detail.json() as {
      project: string;
      source: string;
      qualityFlags: { secretsDetected: boolean };
    };
    expect(task.project).not.toContain('projsecret');
    expect(task.source).not.toContain('srcsecret');
    expect(task.qualityFlags.secretsDetected).toBe(true);

    const store = fs.readFileSync(path.join(dir, 'tasks.seed.json'), 'utf8');
    for (const secret of ['projsecret', 'srcsecret', 'petsecret', 'petsrc']) {
      expect(store).not.toContain(secret);
    }
  });

  it('удаляет рабочую задачу и не трогает pet/неизвестные', async () => {
    const dir = makeTempDir();
    copyFixtures(dir, ['tasks.seed.json']);
    const app = makeApp(makeConfig(dir));

    const deleted = await app.inject({ method: 'DELETE', url: '/api/tasks/AB%231001' });
    expect(deleted.statusCode).toBe(200);
    expect(deleted.json()).toEqual({ taskId: 'AB#1001', deleted: true });

    const list = await app.inject({ method: 'GET', url: '/api/tasks' });
    expect(list.statusCode).toBe(200);
    const ids = (list.json() as { items: Array<{ taskId: string }> }).items.map((item) => item.taskId);
    expect(ids).not.toContain('AB#1001');
    expect(ids).toContain('AB#1002');

    const stored = JSON.parse(
      fs.readFileSync(path.join(dir, 'tasks.seed.json'), 'utf8'),
    ) as { tasks: Array<{ taskId: string }> };
    expect(stored.tasks.map((task) => task.taskId)).not.toContain('AB#1001');

    const again = await app.inject({ method: 'DELETE', url: '/api/tasks/AB%231001' });
    expect(again.statusCode).toBe(404);
    expect(errorCode(again.body)).toBe('NOT_FOUND');

    const pet = await app.inject({ method: 'DELETE', url: '/api/tasks/PET%231' });
    expect(pet.statusCode).toBe(404);
  });

  it('нормализует ошибки запроса: 400, 413, 404', async () => {
    const dir = makeTempDir();
    const app = makeApp(makeConfig(dir));

    const malformed = await app.inject({
      method: 'POST',
      url: '/api/tasks/import',
      headers: { 'content-type': 'application/json' },
      payload: '{"bad":',
    });
    expect(malformed.statusCode).toBe(400);
    expect(errorCode(malformed.body)).toBe('BAD_REQUEST');

    const shape = await app.inject({
      method: 'POST',
      url: '/api/tasks/import',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ foo: 1 }),
    });
    expect(shape.statusCode).toBe(400);

    const bigPayload = JSON.stringify([
      {
        taskId: 'BIG',
        project: 'P',
        projectType: 'work',
        title: 't',
        description: 'x'.repeat(1_100_000),
      },
    ]);
    const big = await app.inject({
      method: 'POST',
      url: '/api/tasks/import',
      headers: { 'content-type': 'application/json' },
      payload: bigPayload,
    });
    expect(big.statusCode).toBe(413);
    expect(errorCode(big.body)).toBe('PAYLOAD_TOO_LARGE');

    const unknown = await app.inject({ method: 'GET', url: '/api/unknown' });
    expect(unknown.statusCode).toBe(404);
    expect(errorCode(unknown.body)).toBe('NOT_FOUND');

    const badId = await app.inject({ method: 'GET', url: '/api/competences/abc/study' });
    expect(badId.statusCode).toBe(400);
    expect(errorCode(badId.body)).toBe('BAD_REQUEST');
  });
});

describe('server matching, evidence and learning', () => {
  it('отдаёт детерминированные матчи, план, пакет и план изучения', async () => {
    const dir = makeTempDir();
    copyFixtures(dir, ['profile.seed.json', 'goal.seed.json', 'tasks.seed.json']);
    const app = makeApp(makeConfig(dir));

    const matches = await app.inject({ method: 'GET', url: '/api/tasks/AB%231001/matches' });
    expect(matches.statusCode).toBe(200);
    const matchList = matches.json() as Array<{ competenceId: number }>;
    expect(matchList.some((match) => match.competenceId === 8375)).toBe(true);

    const reverse = await app.inject({ method: 'GET', url: '/api/competences/8375/matches' });
    expect(reverse.statusCode).toBe(200);
    const reverseList = reverse.json() as Array<{ taskId: string }>;
    expect(reverseList.some((match) => match.taskId === 'AB#1001')).toBe(true);
    expect(reverseList.some((match) => match.taskId === 'PET#1')).toBe(false);

    const plan = await app.inject({
      method: 'GET',
      url: '/api/tasks/AB%231001/competences/8375/plan',
    });
    expect(plan.statusCode).toBe(200);
    const planBody = plan.json() as { competenceId: number; items: unknown[] };
    expect(planBody.competenceId).toBe(8375);
    expect(planBody.items.length).toBeGreaterThan(0);

    const pack = await app.inject({
      method: 'GET',
      url: '/api/tasks/AB%231001/competences/8375/pack',
    });
    expect(pack.statusCode).toBe(200);
    expect((pack.json() as { defenseComment: string }).defenseComment.length).toBeGreaterThan(10);

    const markdown = await app.inject({
      method: 'GET',
      url: '/api/tasks/AB%231001/competences/8375/pack?format=markdown',
    });
    expect(markdown.statusCode).toBe(200);
    expect(markdown.headers['content-type']).toContain('text/markdown');
    expect(markdown.body).toContain('## Чек-лист');
    expect(markdown.body).toContain('## Комментарий к защите');

    const badFormat = await app.inject({
      method: 'GET',
      url: '/api/tasks/AB%231001/competences/8375/pack?format=xml',
    });
    expect(badFormat.statusCode).toBe(400);

    const study = await app.inject({ method: 'GET', url: '/api/competences/8375/study' });
    expect(study.statusCode).toBe(200);
    const studyBody = study.json() as {
      competenceId: number;
      concepts: string[];
      resources: unknown[];
      status: string;
    };
    expect(studyBody.competenceId).toBe(8375);
    expect(studyBody.concepts.length).toBeGreaterThanOrEqual(4);
    expect(studyBody.resources.length).toBeGreaterThanOrEqual(2);
    expect(studyBody.status).toBe('planned');

    const missingStudy = await app.inject({ method: 'GET', url: '/api/competences/999999/study' });
    expect(missingStudy.statusCode).toBe(404);
  });

  it('возвращает 404, если матча задачи и компетенции нет', async () => {
    const dir = makeTempDir();
    const store = JSON.parse(
      fs.readFileSync(path.join(fixtures, 'tasks.seed.json'), 'utf8'),
    ) as { schemaVersion: string; tasks: unknown[] };
    store.tasks.push({
      taskId: 'AB#EMPTY',
      source: 'manual',
      project: 'Рабочий проект',
      projectType: 'work',
      title: 'Обычная заметка',
      description: 'Текст без ключевых сигналов',
      acceptanceCriteria: [],
      artifacts: [],
      rawText: 'обычная заметка',
      qualityFlags: { hasAC: false, hasArtifacts: false, secretsDetected: false },
      revision: 1,
      createdAt: '2026-12-17T10:00:00.000Z',
      updatedAt: '2026-12-17T10:00:00.000Z',
    });
    fs.writeFileSync(path.join(dir, 'tasks.seed.json'), JSON.stringify(store));
    const app = makeApp(makeConfig(dir));

    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks/AB%23EMPTY/competences/8375/plan',
    });
    expect(res.statusCode).toBe(404);
    expect(errorCode(res.body)).toBe('NOT_FOUND');
  });

  it('берёт matrixVersion из config.matrixPath', async () => {
    const dir = makeTempDir();
    copyFixtures(dir, ['tasks.seed.json']);

    const matrix = JSON.parse(fs.readFileSync(baseMatrixPath, 'utf8')) as { version: string };
    matrix.version = 'matrix-config-test-999';
    const altDir = makeTempDir();
    const altMatrix = path.join(altDir, 'matrix.seed.json');
    fs.writeFileSync(altMatrix, JSON.stringify(matrix));

    const app = makeApp(makeConfig(dir, { matrixPath: altMatrix }));

    const matches = await app.inject({ method: 'GET', url: '/api/tasks/AB%231001/matches' });
    expect(matches.statusCode).toBe(200);
    const matchList = matches.json() as Array<{ matrixVersion: string }>;
    expect(matchList.length).toBeGreaterThan(0);
    expect(matchList.every((match) => match.matrixVersion === 'matrix-config-test-999')).toBe(true);

    const reverse = await app.inject({ method: 'GET', url: '/api/competences/8375/matches' });
    expect(reverse.statusCode).toBe(200);
    const reverseList = reverse.json() as Array<{ matrixVersion: string }>;
    expect(reverseList.length).toBeGreaterThan(0);
    expect(reverseList.every((match) => match.matrixVersion === 'matrix-config-test-999')).toBe(true);

    const pack = await app.inject({
      method: 'GET',
      url: '/api/tasks/AB%231001/competences/8375/pack',
    });
    expect(pack.statusCode).toBe(200);
    expect((pack.json() as { matrixVersion: string }).matrixVersion).toBe('matrix-config-test-999');
  });

  it('не утекает stack trace и пути при внутренней ошибке', async () => {
    const dir = makeTempDir();
    copyFixtures(dir);
    const missingMatrixDir = makeTempDir();
    const missingMatrix = path.join(missingMatrixDir, 'missing-matrix.json');
    const app = makeApp(makeConfig(dir, { matrixPath: missingMatrix }));

    const res = await app.inject({ method: 'GET', url: '/api/progress' });
    expect(res.statusCode).toBe(500);
    const body = res.json() as { error: { code: string; message: string } };
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(body.error.message).toBe('Внутренняя ошибка сервера');
    const text = responseText(res.body);
    expect(text).not.toContain('stack');
    expect(text).not.toContain('matrix.seed.json');
    expect(text).not.toContain(missingMatrixDir);
    expect(text).not.toContain(dir);
    expect(text).not.toContain('C:\\');
    expect(res.body).not.toContain('C:\\');
  });
});
