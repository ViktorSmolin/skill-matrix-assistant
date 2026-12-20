import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadServerConfig } from '../src/server/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('loadServerConfig', () => {
  it('возвращает значения по умолчанию', () => {
    const config = loadServerConfig({});
    expect(config.host).toBe('0.0.0.0');
    expect(config.port).toBe(3000);
    expect(config.logLevel).toBe('info');
    expect(path.basename(config.matrixPath)).toBe('matrix.seed.json');
    expect(path.basename(config.criteriaPath)).toBe('criteria.seed.json');
    expect(path.basename(config.resourcesPath)).toBe('resources.seed.json');
    expect(config.now).toBeUndefined();
  });

  it('не берёт APP_* из process.env, если передан свой env', () => {
    const keys = ['APP_DATA_DIR', 'APP_MATRIX_PATH', 'APP_CRITERIA_PATH', 'APP_RESOURCES_PATH'] as const;
    const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
    try {
      process.env.APP_DATA_DIR = path.join(root, 'poison-data');
      process.env.APP_MATRIX_PATH = path.join(root, 'poison-matrix.json');
      process.env.APP_CRITERIA_PATH = path.join(root, 'poison-criteria.json');
      process.env.APP_RESOURCES_PATH = path.join(root, 'poison-resources.json');

      const config = loadServerConfig({});
      expect(config.dataDir).toBe(root);
      expect(config.matrixPath).toBe(path.join(root, 'matrix.seed.json'));
      expect(config.criteriaPath).toBe(path.join(root, 'criteria.seed.json'));
      expect(config.resourcesPath).toBe(path.join(root, 'resources.seed.json'));
    } finally {
      for (const key of keys) {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      }
    }
  });

  it('читает override путей, порта, логов и APP_NOW из env', () => {
    const config = loadServerConfig({
      HOST: '127.0.0.1',
      PORT: '4123',
      LOG_LEVEL: 'debug',
      APP_DATA_DIR: path.join(root, 'tmp-data'),
      APP_MATRIX_PATH: path.join(root, 'custom-matrix.json'),
      APP_CRITERIA_PATH: path.join(root, 'custom-criteria.json'),
      APP_RESOURCES_PATH: path.join(root, 'custom-resources.json'),
      APP_NOW: '2026-12-19T10:00:00+07:00',
    });
    expect(config.host).toBe('127.0.0.1');
    expect(config.port).toBe(4123);
    expect(config.logLevel).toBe('debug');
    expect(config.dataDir).toBe(path.resolve(root, 'tmp-data'));
    expect(config.matrixPath).toBe(path.resolve(root, 'custom-matrix.json'));
    expect(config.criteriaPath).toBe(path.resolve(root, 'custom-criteria.json'));
    expect(config.resourcesPath).toBe(path.resolve(root, 'custom-resources.json'));
    expect(config.now).toBe('2026-12-19T03:00:00.000Z');
  });

  it.each(['abc', '0', '65536', '3.5'])('отклоняет некорректный PORT: %s', (port) => {
    expect(() => loadServerConfig({ PORT: port })).toThrow(/PORT/);
  });

  it('отклоняет некорректный LOG_LEVEL и APP_NOW', () => {
    expect(() => loadServerConfig({ LOG_LEVEL: 'verbose' })).toThrow(/LOG_LEVEL/);
    expect(() => loadServerConfig({ APP_NOW: 'not-a-date' })).toThrow(/APP_NOW/);
  });
});
