import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import {
  SkillMatrixAuthError,
  SkillMatrixMappingError,
  mapOfficialPlan,
  mapSkillMatrixCompetences,
  mapSkillMatrixTarget,
  syncSkillMatrix,
} from '../src/core/skillMatrix/index.js';
import { createApp, type ServerConfig } from '../src/server/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baseMatrixPath = path.join(root, 'matrix.seed.json');
const baseCriteriaPath = path.join(root, 'criteria.seed.json');
const baseResourcesPath = path.join(root, 'resources.seed.json');

const handbook = [
  { id: 8374, is_actual: true, is_draft: false },
  { id: 8375, is_actual: true, is_draft: false },
  { id: 538, is_actual: true, is_draft: false },
  { id: 999, is_actual: false, is_draft: false },
  { id: 1000, is_actual: true, is_draft: true },
];

const employeeCompetences = [
  {
    competence: { id: 8375, competence_name: 'Spec-driven development' },
    knowledge: { knowledge_type: 'Готовится, изучает с нуля' },
    confirmed_at: null,
    created_at: '2026-12-16T09:36:28.363345+00:00',
  },
  {
    competence: { id: 8374, competence_name: 'Проверка AI-результата' },
    knowledge: { knowledge_type: 'Готовится, изучает с нуля' },
    confirmed_at: null,
    created_at: '2026-12-16T09:37:27.361031+00:00',
  },
  {
    competence: { id: 538, competence_name: 'Эффективность' },
    knowledge: { knowledge_type: 'Зачтено, регулярно' },
    confirmed_at: '2024-09-19T10:02:48.452997+00:00',
  },
  {
    competence: { id: 999, competence_name: 'Устаревшая' },
    knowledge: { knowledge_type: 'Зачтено' },
    confirmed_at: '2024-01-01T00:00:00+00:00',
  },
  {
    competence: { id: 1000, competence_name: 'Черновик' },
    knowledge: { knowledge_type: 'Зачтено' },
    confirmed_at: '2024-01-01T00:00:00+00:00',
  },
];

const levels = {
  current_name: 'НЕ ОПРЕДЕЛЕН',
  planned_name: 'Trainee',
  current_scores_main: 0,
  current_scores_add: 7,
  current_scores_leadership: 0,
  remains_score_main: 7,
  remains_scores_add: 0,
  missing_competences: 52,
  missing_clusters: ['AI Engineering', 'JavaScript'],
};

const tempDirs: string[] = [];
const apps: FastifyInstance[] = [];
const servers: http.Server[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-sync-'));
  tempDirs.push(dir);
  return dir;
}

function writeSeeds(dir: string): void {
  fs.writeFileSync(
    path.join(dir, 'profile.seed.json'),
    JSON.stringify({
      schemaVersion: '1.0.0',
      person: { id: 580, name: 'Тест', specialization: 'PRG.FRNT', specId: 28 },
      approvedLevel: 'Middle',
      confirmed: [],
      studying: [],
      matrixVersion: '2026-12-11',
    }),
  );
  fs.writeFileSync(
    path.join(dir, 'goal.seed.json'),
    JSON.stringify({
      schemaVersion: '1.0.0',
      targetLevel: 'Middle+',
      priorities: ['AI_ENGINEERING_FIRST', 'TRAINEE_GATE'],
    }),
  );
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('skill matrix mapping', () => {
  it('фильтрует по актуальному справочнику и делит на confirmed/studying', () => {
    const mapped = mapSkillMatrixCompetences(employeeCompetences, handbook);
    expect(mapped.confirmed).toEqual([
      { competenceId: 538, knowledge: 'Зачтено, регулярно', confirmedAt: '2024-09-19' },
    ]);
    expect(mapped.studying).toEqual([
      { competenceId: 8374, knowledge: 'Готовится, изучает с нуля', addedAt: '2026-12-16' },
      { competenceId: 8375, knowledge: 'Готовится, изучает с нуля', addedAt: '2026-12-16' },
    ]);
  });

  it('маппит официальный план и отклоняет неизвестный уровень', () => {
    expect(mapSkillMatrixTarget(levels)).toBe('Trainee');
    expect(() => mapSkillMatrixTarget({ ...levels, planned_name: 'Staff' })).toThrow(
      SkillMatrixMappingError,
    );
    const official = mapOfficialPlan(levels, '2026-12-20T10:00:00.000Z');
    expect(official).toEqual({
      fetchedAt: '2026-12-20T10:00:00.000Z',
      currentLevel: 'НЕ ОПРЕДЕЛЕН',
      plannedLevel: 'Trainee',
      currentScoresMain: 0,
      currentScoresAdditional: 7,
      currentScoresLeadership: 0,
      remainsMain: 7,
      remainsAdditional: 0,
      missingCompetences: 52,
      missingClusters: ['AI Engineering', 'JavaScript'],
    });
  });
});

describe('syncSkillMatrix', () => {
  it('обновляет profile.seed.json и официальную цель в goal.seed.json', async () => {
    const dir = makeTempDir();
    writeSeeds(dir);
    const requests: Array<{ url: string; auth: string | null }> = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      requests.push({
        url,
        auth: new Headers(init?.headers).get('authorization'),
      });
      if (url.endsWith('/person/get_competences?person_id=580')) return jsonResponse(employeeCompetences);
      if (url.endsWith('/competence/find_by_specialization?spec_id=28')) return jsonResponse(handbook);
      if (url.endsWith('/person/get_levels?person_id=580&matrix_kind=employee')) return jsonResponse(levels);
      return jsonResponse({ error: 'not found' }, 404);
    }) as typeof fetch;

    const result = await syncSkillMatrix({
      token: 'token-123',
      apiBaseUrl: 'https://matrix.test/api/',
      dataDir: dir,
      fetchImpl,
      now: new Date('2026-12-20T10:00:00.000Z'),
    });

    expect(result).toMatchObject({
      personId: 580,
      specId: 28,
      approvedLevel: 'Middle',
      previousTargetLevel: 'Middle+',
      targetLevel: 'Trainee',
      confirmedCount: 1,
      studyingCount: 2,
    });
    expect(requests).toHaveLength(3);
    expect(requests.every((request) => request.auth === 'Bearer token-123')).toBe(true);

    const profile = JSON.parse(fs.readFileSync(path.join(dir, 'profile.seed.json'), 'utf8')) as {
      confirmed: Array<{ competenceId: number }>;
      studying: Array<{ competenceId: number }>;
      official: { plannedLevel: string; missingCompetences: number };
      updatedAt: string;
    };
    expect(profile.confirmed.map((c) => c.competenceId)).toEqual([538]);
    expect(profile.studying.map((c) => c.competenceId)).toEqual([8374, 8375]);
    expect(profile.official.plannedLevel).toBe('Trainee');
    expect(profile.official.missingCompetences).toBe(52);
    expect(profile.updatedAt).toBe('2026-12-20');

    const goal = JSON.parse(fs.readFileSync(path.join(dir, 'goal.seed.json'), 'utf8')) as {
      targetLevel: string;
    };
    expect(goal.targetLevel).toBe('Trainee');
  });

  it('пробрасывает ошибку авторизации и не меняет файлы', async () => {
    const dir = makeTempDir();
    writeSeeds(dir);
    const beforeProfile = fs.readFileSync(path.join(dir, 'profile.seed.json'), 'utf8');
    const fetchImpl = (async () => jsonResponse({ error: 'auth' }, 401)) as typeof fetch;

    await expect(
      syncSkillMatrix({
        token: 'expired',
        apiBaseUrl: 'https://matrix.test/api',
        dataDir: dir,
        fetchImpl,
      }),
    ).rejects.toBeInstanceOf(SkillMatrixAuthError);
    expect(fs.readFileSync(path.join(dir, 'profile.seed.json'), 'utf8')).toBe(beforeProfile);
  });
});

describe('POST /api/skill-matrix/sync', () => {
  function makeConfig(dataDir: string, apiBaseUrl: string): ServerConfig {
    return {
      host: '127.0.0.1',
      port: 3000,
      logLevel: 'silent',
      dataDir,
      matrixPath: baseMatrixPath,
      criteriaPath: baseCriteriaPath,
      resourcesPath: baseResourcesPath,
      skillMatrixApiUrl: apiBaseUrl,
      now: '2026-12-20T10:00:00.000Z',
    };
  }

  it('требует Bearer-токен и синхронизирует данные через API', async () => {
    const dir = makeTempDir();
    writeSeeds(dir);
    const receivedAuth: Array<string | undefined> = [];
    const server = http.createServer((req, res) => {
      receivedAuth.push(req.headers.authorization);
      if (req.url === '/api/person/get_competences?person_id=580') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(employeeCompetences));
        return;
      }
      if (req.url === '/api/competence/find_by_specialization?spec_id=28') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(handbook));
        return;
      }
      if (req.url === '/api/person/get_levels?person_id=580&matrix_kind=employee') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(levels));
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    const app = createApp(makeConfig(dir, `http://127.0.0.1:${port}/api`), { logger: false });
    apps.push(app);

    const unauthorized = await app.inject({
      method: 'POST',
      url: '/api/skill-matrix/sync',
    });
    expect(unauthorized.statusCode).toBe(401);
    expect((unauthorized.json() as { error: { code: string } }).error.code).toBe('UNAUTHORIZED');

    const response = await app.inject({
      method: 'POST',
      url: '/api/skill-matrix/sync',
      headers: { authorization: 'Bearer browser-token' },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      targetLevel: string;
      confirmedCount: number;
      studyingCount: number;
    };
    expect(body).toMatchObject({ targetLevel: 'Trainee', confirmedCount: 1, studyingCount: 2 });
    expect(receivedAuth).toEqual([
      'Bearer browser-token',
      'Bearer browser-token',
      'Bearer browser-token',
    ]);

    const goal = JSON.parse(fs.readFileSync(path.join(dir, 'goal.seed.json'), 'utf8')) as {
      targetLevel: string;
    };
    expect(goal.targetLevel).toBe('Trainee');
  });

  it('отдаёт 401 при истёкшем токене внешней матрицы', async () => {
    const dir = makeTempDir();
    writeSeeds(dir);
    const server = http.createServer((_req, res) => {
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ message: 'Unauthorized' }));
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    const app = createApp(makeConfig(dir, `http://127.0.0.1:${port}/api`), { logger: false });
    apps.push(app);

    const response = await app.inject({
      method: 'POST',
      url: '/api/skill-matrix/sync',
      headers: { authorization: 'Bearer expired-token' },
    });
    expect(response.statusCode).toBe(401);
    expect((response.json() as { error: { code: string } }).error.code).toBe('UNAUTHORIZED');
  });
});
