import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { getCriteriaCard, loadCriteriaSeed } from '../src/core/criteria/index.js';
import { importTasksFromFile, loadTasks } from '../src/core/tasks/index.js';
import {
  PROMPT_REGISTRY,
  scoreMatchesWithLlm,
  validateLlmMatches,
} from '../src/core/llm/index.js';
import {
  GatewayProvider,
  LlmNotConfiguredError,
  createProvider,
  type LlmProvider,
} from '../src/core/llm/providers.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(root, 'tests', 'fixtures', 'tasks.seed.json');
const criteria = loadCriteriaSeed(path.join(root, 'criteria.seed.json'));
const card = getCriteriaCard(criteria, 8375)!;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-llm-'));
importTasksFromFile(fixture, { dataDir: tmp });
const task = loadTasks(tmp).tasks.find((t) => t.taskId === 'AB#1001')!;

function stubProvider(handler: (input: { system: string; user: string }) => Promise<string>): LlmProvider {
  return { name: 'stub', model: 'stub-model', complete: handler };
}

function validResponse(quote: string) {
  return JSON.stringify({
    matches: [
      {
        competenceId: 8375,
        verdict: 'needs_evidence',
        confidence: 80,
        matchedCriteria: ['спецификация'],
        missingEvidence: ['Нет артефакта: spec'],
        evidenceQuotes: [quote],
      },
    ],
  });
}

describe('llm adapter', () => {
  it('PromptRegistry содержит match-task@1.0.0 и собирает непустой промпт', () => {
    const entry = PROMPT_REGISTRY['match-task'];
    expect(entry).toBeDefined();
    expect(entry.id).toBe('match-task');
    expect(entry.version).toBe('1.0.0');
    const prompt = entry.build({ task, cards: [card] });
    expect(prompt.system.length).toBeGreaterThan(10);
    expect(prompt.user).toContain('AB#1001');
    expect(prompt.user).toContain('8375');
  });

  it('createProvider без env бросает LlmNotConfiguredError', () => {
    expect(() => createProvider({})).toThrowError(LlmNotConfiguredError);
    expect(() => createProvider({})).toThrowError(/LLM недоступна/);
  });

  it('createProvider с env создаёт GatewayProvider без сетевого вызова', () => {
    const provider = createProvider({ LLM_BASE_URL: 'http://invalid', LLM_MODEL: 'm' });
    expect(provider).toBeInstanceOf(GatewayProvider);
    expect(provider.model).toBe('m');
  });

  it('валидный ответ stub даёт ok:true и создаёт LlmRun, секреты маскируются', async () => {
    let captured = '';
    const taskWithSecret = {
      ...task,
      description: `${task.description} password=secret token=xyz`,
    };
    const provider = stubProvider(async (input) => {
      captured = input.user;
      return validResponse('спецификация');
    });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-llm-ok-'));
    const result = await scoreMatchesWithLlm(taskWithSecret, [card], provider, { dataDir: dir });
    expect(result.ok).toBe(true);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0].competenceId).toBe(8375);
    expect(captured).not.toContain('secret');
    expect(captured).not.toContain('xyz');
    expect(captured).toContain('***');
    const runFile = path.join(dir, 'llm-runs', `${result.runId}.json`);
    expect(fs.existsSync(runFile)).toBe(true);
    const run = JSON.parse(fs.readFileSync(runFile, 'utf8')) as {
      ok: boolean;
      inputHash: string;
      promptVersion: string;
    };
    expect(run.ok).toBe(true);
    expect(run.promptVersion).toBe('1.0.0');
    expect(run.inputHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('пустой matches:[] — валидный ответ ok:true', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-llm-empty-'));
    const result = await scoreMatchesWithLlm(task, [card], stubProvider(async () => '{"matches":[]}'), {
      dataDir: dir,
    });
    expect(result.ok).toBe(true);
    expect(result.matches).toEqual([]);
  });

  it('чужой competenceId и невалидная цитата отклоняются', () => {
    expect(() => validateLlmMatches(validResponse('спецификация'), [8326], 'спецификация')).toThrowError(
      /Недопустимый competenceId/,
    );
    expect(() => validateLlmMatches(validResponse('нет такого текста'), [8375], 'исходный текст')).toThrowError(
      /Цитата отсутствует/,
    );
  });

  it('ошибка провайдера превращается в ok:false и LlmRun.ok=false', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-llm-err-'));
    const result = await scoreMatchesWithLlm(
      task,
      [card],
      stubProvider(async () => {
        throw new Error('network down');
      }),
      { dataDir: dir },
    );
    expect(result.ok).toBe(false);
    expect(result.error).toContain('network down');
    const run = JSON.parse(
      fs.readFileSync(path.join(dir, 'llm-runs', `${result.runId}.json`), 'utf8'),
    ) as { ok: boolean; error?: string };
    expect(run.ok).toBe(false);
    expect(run.error).toContain('network down');
  });
});
