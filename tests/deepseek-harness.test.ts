import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildMaterialPrompt,
  createDeepSeekHarnessService,
  DeepSeekHarnessError,
  extractMaterials,
  parseDshEvents,
  type MaterialSearchInput,
} from '../src/core/deepseekHarness/index.js';

const input: MaterialSearchInput = {
  competenceId: 8375,
  name: 'Spec-driven development: исполнение спецификации',
  category: 'Основные',
  cluster: 'AI Engineering',
  description: 'До генерации использует структурированную спецификацию.',
  controlEvaluationTools: '100% AI-assisted задач имеют спецификацию.',
  indicator: 'Спецификация, harness-log, PR и тесты.',
  requirements: {
    threshold: '100% AI-assisted задач',
    evidencePackage: ['спецификация', 'PR'],
    taskChecklist: ['Задача из рабочего проекта'],
  },
};

function runnerOutput(text: string) {
  return {
    sessionId: 'session-test',
    text,
  };
}

describe('DeepSeek Harness adapter', () => {
  it('строит промпт с компетенцией и требованием JSON-ответа', () => {
    const prompt = buildMaterialPrompt(input);
    expect(prompt).toContain(input.name);
    expect(prompt).toContain('100% AI-assisted задач');
    expect(prompt).toContain('"materials"');
    expect(prompt).toContain('только веб-поиск');
  });

  it('разбирает NDJSON события dsh и ошибку MISSING_CREDENTIAL', () => {
    const ok = parseDshEvents(
      '{"type":"session","sessionId":"session-1"}\n{"type":"status","phase":"turn_start"}\n{"type":"final","sessionId":"session-1","text":"{\\"materials\\":[]}","reason":{"kind":"completed"}}\n',
    );
    expect(ok).toEqual({ sessionId: 'session-1', text: '{"materials":[]}', error: null });

    const failed = parseDshEvents(
      '{"type":"final","reason":{"kind":"error","error":{"code":"MISSING_CREDENTIAL","message":"no API key"}}}\n',
    );
    expect(failed.error).toEqual({ code: 'MISSING_CREDENTIAL', message: 'no API key' });
  });

  it('валидирует материалы, отбрасывает не-http ссылки, дубли и лишние записи', () => {
    const materials = extractMaterials(
      '```json\n{"materials":[' +
        '{"title":"React Learn","url":"https://react.dev/learn","source":"react.dev","snippet":"s","reason":"r"},' +
        '{"title":"Bad","url":"javascript:alert(1)","source":"x","snippet":"","reason":""},' +
        '{"title":"Duplicate","url":"https://react.dev/learn","source":"x","snippet":"","reason":""},' +
        '{"title":"MDN","url":"https://developer.mozilla.org/","source":"MDN","snippet":"","reason":""},' +
        '{"title":"Third","url":"https://example.com/3","source":"example","snippet":"","reason":""},' +
        '{"title":"Fourth","url":"https://example.com/4","source":"example","snippet":"","reason":""}' +
        ']}\n```',
    );
    expect(materials).toHaveLength(3);
    expect(materials[0]).toMatchObject({ title: 'React Learn', source: 'react.dev' });
    expect(materials[1].url).toBe('https://developer.mozilla.org/');
    expect(() => extractMaterials('not json')).toThrowError(DeepSeekHarnessError);
  });

  it('возвращает материалы через сервис, пишет лог и не раскрывает промпт', async () => {
    const logDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-harness-'));
    try {
      let seenPrompt = '';
      const service = createDeepSeekHarnessService({
        logDir,
        runner: async (prompt) => {
          seenPrompt = prompt;
          return runnerOutput(
            '{"materials":[{"title":"React","url":"https://react.dev/","source":"react.dev","snippet":"learn","reason":"official"}]}',
          );
        },
      });
      const result = await service.searchMaterials(input);
      expect(seenPrompt).toContain(input.name);
      expect(result.sessionId).toBe('session-test');
      expect(result.materials).toEqual([
        {
          title: 'React',
          url: 'https://react.dev/',
          source: 'react.dev',
          snippet: 'learn',
          reason: 'official',
        },
      ]);
      const files = fs.readdirSync(logDir);
      expect(files).toHaveLength(1);
      const log = fs.readFileSync(path.join(logDir, files[0]), 'utf8');
      expect(log).toContain('deepseek_harness');
      expect(log).toContain('"operation": "materials-search"');
      expect(log).toContain('https://react.dev/');
      expect(log).not.toContain(input.description);
    } finally {
      fs.rmSync(logDir, { recursive: true, force: true });
    }
  });

  it('преобразует ошибку раннера в DeepSeekHarnessError', async () => {
    const service = createDeepSeekHarnessService({
      runner: async () => {
        throw new DeepSeekHarnessError('нет ключа', 'HARNESS_UNAVAILABLE', 503);
      },
    });
    await expect(service.searchMaterials(input)).rejects.toMatchObject({
      name: 'DeepSeekHarnessError',
      code: 'HARNESS_UNAVAILABLE',
      httpStatus: 503,
    });
  });
});
