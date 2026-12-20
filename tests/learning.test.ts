import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { getCriteriaCard, listCriteriaCards, loadCriteriaSeed } from '../src/core/criteria/index.js';
import {
  buildStudyPlan,
  formatStudyPlanText,
  isResourceFresh,
  loadResourcesSeed,
} from '../src/core/learning/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const criteria = loadCriteriaSeed(path.join(root, 'criteria.seed.json'));
const resources = loadResourcesSeed(path.join(root, 'resources.seed.json'));
const now = new Date('2026-12-19T00:00:00.000Z');

describe('learning coach', () => {
  it('resources.seed.json покрывает все 18 компетенций минимум двумя материалами', () => {
    const cards = listCriteriaCards(criteria);
    expect(cards).toHaveLength(18);
    for (const card of cards) {
      const list = resources.resources.filter((r) => r.competenceId === card.id);
      expect(list.length).toBeGreaterThanOrEqual(2);
      for (const r of list) {
        expect(r.title).toBeTruthy();
        expect(r.url).toMatch(/^https?:\/\//);
        expect(r.sourceType).toBeTruthy();
        expect(r.verifiedAt).toBeTruthy();
        expect(r.ttlDays).toBeGreaterThan(0);
      }
    }
  });

  it('buildStudyPlan для 8375 даёт 4–5 понятий, 2–3 свежих ресурса, практику и самопроверку', () => {
    const plan = buildStudyPlan(8375, criteria, resources, now);
    expect(plan.competenceName).toContain('Spec-driven development');
    expect(plan.concepts.length).toBeGreaterThanOrEqual(4);
    expect(plan.concepts.length).toBeLessThanOrEqual(5);
    expect(plan.resources.length).toBeGreaterThanOrEqual(2);
    expect(plan.resources.length).toBeLessThanOrEqual(3);
    expect(plan.resources.every((r) => r.fresh)).toBe(true);
    expect(plan.practice.action.length).toBeGreaterThan(10);
    expect(plan.practice.expectedArtifact.length).toBeGreaterThan(5);
    expect(plan.selfCheck).toEqual((getCriteriaCard(criteria, 8375)?.criteria.questionsForApprover ?? []).slice(0, 3));
    expect(plan.status).toBe('planned');
  });

  it('просроченные материалы отсекаются по TTL', () => {
    const late = new Date('2030-01-01T00:00:00.000Z');
    const plan = buildStudyPlan(8375, criteria, resources, late);
    expect(plan.resources).toEqual([]);
    expect(isResourceFresh(resources.resources[0], late)).toBe(false);
    expect(isResourceFresh({ ...resources.resources[0], verifiedAt: null }, now)).toBe(false);
  });

  it('formatStudyPlanText содержит обязательные секции, неизвестный id — ошибка', () => {
    const plan = buildStudyPlan(8375, criteria, resources, now);
    const text = formatStudyPlanText(plan);
    for (const heading of ['## Понятия', '## Материалы', '## Практика', '## Самопроверка']) {
      expect(text).toContain(heading);
    }
    expect(() => buildStudyPlan(999999, criteria, resources, now)).toThrowError(/отсутствует/);
  });
});
