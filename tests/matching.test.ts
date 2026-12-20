import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { getCriteriaCard, listCriteriaCards, loadCriteriaSeed } from '../src/core/criteria/index.js';
import { importTasksFromFile, loadTasks, type TaskCard } from '../src/core/tasks/index.js';
import { matchCompetence, matchTask } from '../src/core/matching/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(root, 'tests', 'fixtures', 'tasks.seed.json');
const criteria = loadCriteriaSeed(path.join(root, 'criteria.seed.json'));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-match-'));
importTasksFromFile(fixture, { dataDir: dir });
const { tasks } = loadTasks(dir);

function sourceHaystack(task: TaskCard): string {
  return [
    task.title,
    task.description,
    ...task.acceptanceCriteria,
    ...task.artifacts.flatMap((a) => [a.label ?? '', a.summary ?? '']),
  ].join('\n');
}

describe('criteria seed', () => {
  it('загружает 18 карточек и находит 8375', () => {
    expect(listCriteriaCards(criteria)).toHaveLength(18);
    const card = getCriteriaCard(criteria, 8375);
    expect(card?.name).toContain('Spec-driven development');
  });
});

describe('deterministic matching', () => {
  it('отбрасывает pet-задачу', () => {
    const pet: TaskCard = {
      ...tasks[0],
      taskId: 'PET#X',
      projectType: 'pet',
      rawText: tasks[0].rawText,
    };
    expect(matchTask(pet, criteria.competencies)).toEqual([]);
  });

  it('AB#1001 получает needs_evidence по 8375 с недостающими spec/log', () => {
    const task = tasks.find((t) => t.taskId === 'AB#1001')!;
    const matches = matchTask(task, criteria.competencies);
    const m = matches.find((x) => x.competenceId === 8375);
    expect(m).toBeDefined();
    expect(m?.verdict).toBe('needs_evidence');
    expect(m?.confidence).toBeGreaterThanOrEqual(75);
    expect(m?.missingEvidence).toEqual(
      expect.arrayContaining(['Нет артефакта: spec', 'Нет артефакта: log']),
    );
    expect(m?.evidenceQuotes.length).toBeGreaterThan(0);
    const hay = sourceHaystack(task);
    for (const quote of m?.evidenceQuotes ?? []) expect(hay).toContain(quote);
    expect(criteria.competencies.some((c) => c.id === m?.competenceId)).toBe(true);
  });

  it('AB#1002 без артефактов не получает ready_for_review', () => {
    const task = tasks.find((t) => t.taskId === 'AB#1002')!;
    const m = matchTask(task, criteria.competencies).find((x) => x.competenceId === 8375);
    expect(m).toBeDefined();
    expect(m?.verdict).toBe('needs_evidence');
    expect(m?.missingEvidence.length).toBeGreaterThan(0);
  });

  it('полное покрытие чек-листа/артефактов/метрики даёт ready_for_review', () => {
    const card = getCriteriaCard(criteria, 8375)!;
    const fullText = [...card.criteria.taskChecklist, ...card.criteria.candidateTaskSignals, '100%'].join(' ');
    const fullTask: TaskCard = {
      ...tasks[0],
      taskId: 'AB#FULL',
      rawText: fullText,
      artifacts: ['spec', 'log', 'pr', 'test_report'].map((type) => ({ type, label: type, summary: type })),
    };
    const m = matchTask(fullTask, criteria.competencies).find((x) => x.competenceId === 8375);
    expect(m?.verdict).toBe('ready_for_review');
    expect(m?.missingEvidence).toEqual([]);
    expect(m?.confidence).toBeGreaterThanOrEqual(75);
  });

  it('использует явный matrixVersion в matchTask и matchCompetence', () => {
    const task = tasks.find((t) => t.taskId === 'AB#1001')!;
    const forward = matchTask(task, criteria.competencies, 'criteria.seed.json@1.0.0', 'matrix-explicit-1');
    expect(forward.length).toBeGreaterThan(0);
    expect(forward.every((m) => m.matrixVersion === 'matrix-explicit-1')).toBe(true);
    const reverse = matchCompetence(8375, tasks, criteria, 'matrix-explicit-2');
    expect(reverse.length).toBeGreaterThan(0);
    expect(reverse.every((m) => m.matrixVersion === 'matrix-explicit-2')).toBe(true);
  });

  it('обратный поиск 8375 сортирует ready раньше needs и не включает pet', () => {
    const card = getCriteriaCard(criteria, 8375)!;
    const fullTask: TaskCard = {
      ...tasks[0],
      taskId: 'AB#FULL',
      rawText: [...card.criteria.taskChecklist, ...card.criteria.candidateTaskSignals, '100%'].join(' '),
      artifacts: ['spec', 'log', 'pr', 'test_report'].map((type) => ({ type, label: type, summary: type })),
    };
    const pet: TaskCard = { ...tasks[0], taskId: 'PET#X', projectType: 'pet' };
    const reverse = matchCompetence(8375, [fullTask, ...tasks, pet], criteria);
    expect(reverse[0].taskId).toBe('AB#FULL');
    expect(reverse[0].verdict).toBe('ready_for_review');
    expect(reverse.map((m) => m.taskId)).not.toContain('PET#X');
    expect(reverse.every((m) => m.verdict === 'ready_for_review' || m.verdict === 'needs_evidence')).toBe(true);
    const needsIndex = reverse.findIndex((m) => m.verdict === 'needs_evidence');
    expect(needsIndex).toBeGreaterThan(0);
  });
});
