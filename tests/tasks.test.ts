import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { importTasks, importTasksFromFile, loadTasks } from '../src/core/tasks/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(root, 'tests', 'fixtures', 'tasks.seed.json');
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-tasks-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('tasks ingestion', () => {
  it('импортирует рабочие задачи, отклоняет pet и обновляет по taskId без дублей', () => {
    const dir = makeTempDir();
    const first = importTasksFromFile(fixture, { dataDir: dir });
    expect(first.imported).toBe(2);
    expect(first.updated).toBe(0);
    expect(first.rejected).toBe(1);
    expect(first.rejectedTasks[0].taskId).toBe('PET#1');
    expect(first.rejectedTasks[0].reason).toContain('work');

    const store = loadTasks(dir);
    expect(store.tasks.map((t) => t.taskId).sort()).toEqual(['AB#1001', 'AB#1002']);
    expect(store.tasks.find((t) => t.taskId === 'PET#1')).toBeUndefined();
    expect(store.tasks.find((t) => t.taskId === 'AB#1001')?.revision).toBe(1);

    const second = importTasksFromFile(fixture, { dataDir: dir });
    expect(second.imported).toBe(0);
    expect(second.updated).toBe(2);
    const updated = loadTasks(dir);
    expect(updated.tasks).toHaveLength(2);
    expect(updated.tasks.find((t) => t.taskId === 'AB#1001')?.revision).toBe(2);
  });

  it('маскирует секреты и отклоняет unknown-проекты', () => {
    const dir = makeTempDir();
    const summary = importTasks({
      tasks: [
        {
          taskId: 'WORK#1',
          project: 'Рабочий проект',
          projectType: 'work',
          title: 'Отладка',
          description: 'Authorization: Bearer abc123 password=secret token=xyz',
          acceptanceCriteria: ['ok'],
          artifacts: [],
        },
        {
          taskId: 'UNK#1',
          project: 'Неизвестно',
          projectType: 'unknown',
          title: 'Задача',
          description: '',
          acceptanceCriteria: [],
          artifacts: [],
        },
      ],
    }, { dataDir: dir });
    expect(summary.imported).toBe(1);
    expect(summary.rejected).toBe(1);
    const task = loadTasks(dir).tasks.find((t) => t.taskId === 'WORK#1')!;
    expect(task.qualityFlags.secretsDetected).toBe(true);
    expect(task.description).not.toContain('abc123');
    expect(task.description).not.toContain('secret');
    expect(task.description).not.toContain('xyz');
    expect(task.rawText).not.toContain('abc123');
  });
});
