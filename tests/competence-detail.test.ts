import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildCompetenceDetail } from '../src/core/competenceDetail/index.js';
import { loadCriteriaSeed } from '../src/core/criteria/index.js';
import { loadResourcesSeed } from '../src/core/learning/index.js';
import { loadMatrixSeed } from '../src/core/matrix/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const matrix = loadMatrixSeed(path.join(root, 'matrix.seed.json'));
const criteria = loadCriteriaSeed(path.join(root, 'criteria.seed.json'));
const resources = loadResourcesSeed(path.join(root, 'resources.seed.json'));
const fixedNow = new Date('2026-12-19T00:00:00.000Z');

describe('competence detail', () => {
  it('собирает поля матрицы, требования, проверяющего и StudyPlan', () => {
    const detail = buildCompetenceDetail(8375, matrix, criteria, resources, fixedNow);
    expect(detail).not.toBeNull();
    expect(detail).toMatchObject({
      id: 8375,
      name: 'Spec-driven development: исполнение спецификации',
      category: 'Основные',
      cluster: 'AI Engineering',
      usefulResources: null,
      approver: 'ТОКАРЕНКО ПАВЕЛ ВЛАДИМИРОВИЧ',
    });
    expect(detail?.description).toContain('структурированную спецификацию');
    expect(detail?.controlEvaluationTools).toContain('AI-assisted');
    expect(detail?.indicator).toContain('harness-log');
    expect(detail?.requirements).toEqual({
      threshold: expect.stringContaining('100%'),
      evidencePackage: expect.arrayContaining(['harness-log (лог AI-ассистента)']),
      taskChecklist: expect.arrayContaining(['Задача из рабочего проекта и рабочего трекера']),
    });
    expect(detail?.requirements).not.toHaveProperty('questionsForApprover');
    expect(detail?.studyPlan).toMatchObject({
      competenceId: 8375,
      status: 'planned',
      practice: { action: expect.any(String), expectedArtifact: expect.any(String) },
    });
    expect(detail?.studyPlan?.resources.length).toBeGreaterThanOrEqual(2);
    expect(detail?.studyPlan?.selfCheck.length).toBeGreaterThanOrEqual(3);
  });

  it('возвращает null для неизвестного id и fallback для компетенции вне критериев', () => {
    expect(buildCompetenceDetail(999999, matrix, criteria, resources, fixedNow)).toBeNull();

    const criteriaIds = new Set(criteria.competencies.map((card) => card.id));
    const matrixOnly = matrix.competencies.find((item) => !criteriaIds.has(item.id));
    expect(matrixOnly).toBeDefined();

    const fallback = buildCompetenceDetail(matrixOnly!.id, matrix, criteria, resources, fixedNow);
    expect(fallback).toMatchObject({
      id: matrixOnly!.id,
      name: matrixOnly!.name,
      requirements: null,
      approver: null,
      studyPlan: null,
    });
  });

  it('сохраняет fallback без материалов и учитывает переданный now для TTL', () => {
    const noResources = buildCompetenceDetail(
      8375,
      matrix,
      criteria,
      { schemaVersion: '1.0.0', resources: [] },
      fixedNow,
    );
    expect(noResources?.studyPlan?.resources).toEqual([]);
    expect(noResources?.studyPlan?.practice.action).toBeTruthy();
    expect(noResources?.studyPlan?.selfCheck.length).toBeGreaterThan(0);

    const expired = buildCompetenceDetail(
      8375,
      matrix,
      criteria,
      resources,
      new Date('2030-01-01T00:00:00.000Z'),
    );
    expect(expired?.studyPlan?.resources).toEqual([]);
  });

  it('нормализует пустые и пробельные поля матрицы', () => {
    const sparseMatrix = {
      ...matrix,
      competencies: [
        {
          ...matrix.competencies[0],
          id: 999001,
          description: '   ',
          controlEvaluationTools: '',
          usefulResources: ' \n ',
          indicator: '',
        },
      ],
    };
    const detail = buildCompetenceDetail(999001, sparseMatrix, criteria, resources, fixedNow);
    expect(detail).toMatchObject({
      id: 999001,
      description: null,
      controlEvaluationTools: null,
      usefulResources: null,
      indicator: null,
      requirements: null,
      approver: null,
      studyPlan: null,
    });
  });
});
