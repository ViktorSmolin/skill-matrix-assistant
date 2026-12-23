import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DeepSeekHarnessError } from '../src/core/deepseekHarness/index.js';
import {
  buildHumanDescriptionPrompt,
  createHumanDescriptionService,
  loadHumanDescriptionSkill,
  type HumanDescriptionInput,
} from '../src/core/humanDescription/index.js';

const input: HumanDescriptionInput = {
  competenceId: 8375,
  name: 'Spec-driven development: исполнение спецификации',
  category: 'Основные',
  cluster: 'AI Engineering',
  description:
    'До генерации использует структурированную спецификацию: цель, контекст, acceptance criteria, ограничения, non-goals, тесты и definition of done.',
  controlEvaluationTools: '100% AI-assisted задач имеют спецификацию.',
  indicator: 'Спецификация, harness-log, PR и тесты.',
  requirements: {
    threshold: '100% AI-assisted задач',
    evidencePackage: ['спецификация', 'PR'],
    taskChecklist: ['Задача из рабочего проекта'],
  },
};

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function makeDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-human-description-'));
  tempDirs.push(dir);
  return dir;
}

function fixedNow(): Date {
  return new Date('2026-12-23T12:00:00.000Z');
}

describe('human description', () => {
  it('загружает app-скил с маркером раздела «Описание» и строит промпт', () => {
    const rawSkill = fs.readFileSync(
      path.resolve('skills/human-description/SKILL.md'),
      'utf8',
    );
    expect(rawSkill).toContain('app_section: "Описание"');
    expect(rawSkill).toContain('app_screen: "#/competences/:id"');

    const skill = loadHumanDescriptionSkill();
    expect(skill).toContain('Описание простыми словами');
    expect(skill).not.toContain('app_section:');

    const prompt = buildHumanDescriptionPrompt(input);
    expect(prompt).toContain('Описание простыми словами');
    expect(prompt).toContain(input.name);
    expect(prompt).toContain(input.description);
    expect(prompt).toContain('humanDescription');
  });

  it('разбирает JSON, кэширует результат и переиспользует кэш без вызова runner', async () => {
    const dir = makeDir();
    let calls = 0;
    const service = createHumanDescriptionService({
      dataDir: dir,
      logDir: path.join(dir, 'harness-runs'),
      now: fixedNow,
      runner: async (task) => {
        calls += 1;
        expect(task).toContain(input.description);
        return {
          sessionId: 'session-1',
          text: '```json\n{"humanDescription":"На рабочей задаче нужно показать спецификацию и проверку каждого критерия."}\n```',
        };
      },
    });

    const first = await service.humanize(input);
    expect(first).toEqual({
      humanDescription: 'На рабочей задаче нужно показать спецификацию и проверку каждого критерия.',
      cached: false,
      generatedAt: '2026-12-23T12:00:00.000Z',
    });
    expect(calls).toBe(1);

    const second = await service.humanize(input);
    expect(second).toEqual({ ...first, cached: true });
    expect(calls).toBe(1);

    const cachePath = path.join(dir, 'human-descriptions.json');
    const cache = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as Record<string, { inputHash: string }>;
    expect(cache['8375']?.inputHash).toMatch(/^[a-f0-9]{64}$/);

    const logFiles = fs.readdirSync(path.join(dir, 'harness-runs'));
    expect(logFiles).toHaveLength(1);
    const log = fs.readFileSync(path.join(dir, 'harness-runs', logFiles[0]), 'utf8');
    expect(log).toContain('"operation": "human-description"');
    expect(log).toContain('"sessionId": "session-1"');
    expect(log).not.toContain(input.description);
  });

  it('инвалидирует кэш при изменении описания и игнорирует повреждённый кэш', async () => {
    const dir = makeDir();
    let calls = 0;
    const service = createHumanDescriptionService({
      dataDir: dir,
      now: fixedNow,
      runner: async () => {
        calls += 1;
        return { sessionId: 's', text: JSON.stringify({ humanDescription: `вариант ${calls}` }) };
      },
    });
    await service.humanize(input);
    const changed = await service.humanize({ ...input, description: 'Новое описание компетенции.' });
    expect(changed.cached).toBe(false);
    expect(changed.humanDescription).toBe('вариант 2');
    expect(calls).toBe(2);

    const cachePath = path.join(dir, 'human-descriptions.json');
    fs.writeFileSync(cachePath, '{broken', 'utf8');
    const afterBroken = await service.humanize({ ...input, description: 'Ещё одно описание.' });
    expect(afterBroken.cached).toBe(false);
    expect(afterBroken.humanDescription).toBe('вариант 3');
  });

  it('инвалидирует кэш при изменении текста скила', async () => {
    const dir = makeDir();
    const skillPath = path.join(dir, 'SKILL.md');
    fs.writeFileSync(skillPath, 'Описание простыми словами: вариант 1.', 'utf8');
    let calls = 0;
    const service = createHumanDescriptionService({
      dataDir: dir,
      skillPath,
      now: fixedNow,
      runner: async () => {
        calls += 1;
        return { sessionId: 's', text: JSON.stringify({ humanDescription: `ответ ${calls}` }) };
      },
    });
    const first = await service.humanize(input);
    expect(first.cached).toBe(false);
    fs.writeFileSync(skillPath, 'Описание простыми словами: вариант 2.', 'utf8');
    const second = await service.humanize(input);
    expect(second.cached).toBe(false);
    expect(second.humanDescription).toBe('ответ 2');
    expect(calls).toBe(2);
  });

  it('возвращает ошибку для плохого JSON/пустого ответа и не пишет кэш при ошибке runner', async () => {
    const dir = makeDir();
    const invalid = createHumanDescriptionService({
      dataDir: dir,
      runner: async () => ({ sessionId: 's', text: 'not json' }),
    });
    await expect(invalid.humanize(input)).rejects.toMatchObject({
      name: 'DeepSeekHarnessError',
      code: 'INVALID_RESPONSE',
      httpStatus: 502,
    });
    expect(fs.existsSync(path.join(dir, 'human-descriptions.json'))).toBe(false);

    const empty = createHumanDescriptionService({
      dataDir: dir,
      runner: async () => ({ sessionId: 's', text: '{"humanDescription":"   "}' }),
    });
    await expect(empty.humanize(input)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });

    const failing = createHumanDescriptionService({
      dataDir: dir,
      runner: async () => {
        throw new DeepSeekHarnessError('нет ключа', 'HARNESS_UNAVAILABLE', 503);
      },
    });
    await expect(failing.humanize(input)).rejects.toMatchObject({
      code: 'HARNESS_UNAVAILABLE',
      httpStatus: 503,
    });
    expect(fs.existsSync(path.join(dir, 'human-descriptions.json'))).toBe(false);
  });

  it('не вызывает runner для пустого описания', async () => {
    let calls = 0;
    const service = createHumanDescriptionService({
      dataDir: makeDir(),
      runner: async () => {
        calls += 1;
        return { sessionId: 's', text: '{"humanDescription":"x"}' };
      },
    });
    await expect(service.humanize({ ...input, description: '   ' })).rejects.toMatchObject({
      code: 'EMPTY_DESCRIPTION',
      httpStatus: 400,
    });
    expect(calls).toBe(0);
  });
});
