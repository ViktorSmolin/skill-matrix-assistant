import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { getCriteriaCard, getCriteriaVersion, loadCriteriaSeed } from '../src/core/criteria/index.js';
import { importTasksFromFile, loadTasks } from '../src/core/tasks/index.js';
import { matchTask } from '../src/core/matching/index.js';
import {
  buildEvidencePack,
  buildEvidencePlan,
  formatEvidencePackMarkdown,
} from '../src/core/evidence/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(root, 'tests', 'fixtures', 'tasks.seed.json');
const criteria = loadCriteriaSeed(path.join(root, 'criteria.seed.json'));
const card = getCriteriaCard(criteria, 8375)!;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-ev-'));
importTasksFromFile(fixture, { dataDir: dir });
const { tasks } = loadTasks(dir);
const task = tasks.find((t) => t.taskId === 'AB#1001')!;
const suggestion = matchTask(task, criteria.competencies, getCriteriaVersion(criteria)).find(
  (m) => m.competenceId === 8375,
)!;

describe('evidence pack', () => {
  it('строит план: 5 пунктов done, actions по недостающим spec/log', () => {
    const plan = buildEvidencePlan(suggestion, card);
    expect(plan.items).toHaveLength(5);
    expect(plan.items.every((i) => i.status === 'done')).toBe(true);
    expect(plan.actions.some((a) => a.expectedArtifact === 'spec')).toBe(true);
    expect(plan.actions.some((a) => a.expectedArtifact === 'log')).toBe(true);
  });

  it('собирает пакет в формате официальной карточки', () => {
    const pack = buildEvidencePack(suggestion, card, task);
    expect(pack.links.length).toBeGreaterThanOrEqual(3);
    expect(pack.links.every((l) => l.url && l.title)).toBe(true);
    expect(pack.links.some((l) => l.title.includes('PR #456'))).toBe(true);
    expect(pack.defenseComment.length).toBeGreaterThan(20);
    expect(pack.criteriaChecklist).toHaveLength(card.criteria.taskChecklist.length);
    expect(pack.source.description).toBe(card.source?.description ?? '');
    expect(pack.questionsForApprover.length).toBeGreaterThan(0);
    expect(pack.matrixVersion).toBe(suggestion.matrixVersion);
    expect(pack.criteriaVersion).toBe('criteria.seed.json@1.0.0');
  });

  it('артефакт без url попадает в files; markdown содержит нужные разделы', () => {
    const withFile = {
      ...task,
      artifacts: [...task.artifacts, { type: 'screenshot', label: 'screen.png' }],
    };
    const pack = buildEvidencePack(suggestion, card, withFile);
    expect(pack.files).toContainEqual({ name: 'screen.png', type: 'screenshot' });
    expect(pack.links.every((l) => Boolean(l.url))).toBe(true);
    const md = formatEvidencePackMarkdown(pack);
    for (const heading of [
      '## Требования матрицы',
      '## Чек-лист',
      '## Файлы',
      '## Ссылки',
      '## Комментарий к защите',
      '## Вопросы проверяющему',
      '## История',
    ]) {
      expect(md).toContain(heading);
    }
    const readySuggestion = { ...suggestion, verdict: 'ready_for_review' as const, missingEvidence: [] };
    expect(buildEvidencePlan(readySuggestion, card).actions).toEqual([]);
  });

  it('непокрытый пункт чек-листа даёт статус missing и действие', () => {
    const partial = {
      ...suggestion,
      matchedCriteria: suggestion.matchedCriteria.slice(0, 1),
      missingEvidence: [
        ...suggestion.missingEvidence,
        `Не выполнен пункт чек-листа: ${card.criteria.taskChecklist[1]}`,
      ],
    };
    const plan = buildEvidencePlan(partial, card);
    expect(plan.items.filter((i) => i.status === 'missing').length).toBeGreaterThan(0);
    expect(plan.actions.some((a) => a.expectedArtifact === 'evidence')).toBe(true);
  });
});
