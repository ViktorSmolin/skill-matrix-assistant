import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LEVEL_ORDER,
  type LevelName,
  type MatrixCompetence,
  type MatrixSeed,
} from '../shared/index.js';

const PROJECT_ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));

export function resolveMatrixPath(explicitPath?: string): string {
  if (explicitPath) return path.resolve(explicitPath);
  if (process.env.APP_MATRIX_PATH) return path.resolve(process.env.APP_MATRIX_PATH);
  return path.join(PROJECT_ROOT, 'matrix.seed.json');
}

export function loadMatrixSeed(matrixPath?: string): MatrixSeed {
  const filePath = resolveMatrixPath(matrixPath);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Не найден файл матрицы: ${filePath}`);
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Некорректный формат матрицы: ${filePath}`);
  }
  const data = raw as MatrixSeed;
  if (!Array.isArray(data.competencies) || data.competencies.length === 0) {
    throw new Error('В матрице отсутствует список competencies');
  }
  if (!data.thresholds || typeof data.thresholds !== 'object') {
    throw new Error('В матрице отсутствует блок thresholds');
  }
  for (const categoryId of [1, 2, 3, 4]) {
    const byLevel = data.thresholds[String(categoryId)];
    if (!byLevel) throw new Error(`В thresholds нет категории ${categoryId}`);
    for (const level of LEVEL_ORDER) {
      if (typeof byLevel[level] !== 'number') {
        throw new Error(`В thresholds нет порога категории ${categoryId} для уровня ${level}`);
      }
    }
  }
  return data;
}

export function getCompetencesByCategory(matrix: MatrixSeed, categoryId: number): MatrixCompetence[] {
  return matrix.competencies.filter((c) => c.isActual !== false && c.categoryId === categoryId);
}

export function competenceHasLevel(competence: MatrixCompetence, level: LevelName): boolean {
  return competence.levels.some((l) => l.level === level);
}

export function getCompetenceScoreAtLevel(competence: MatrixCompetence, level: LevelName): number {
  const found = competence.levels.find((l) => l.level === level);
  return found ? found.scores : 0;
}

export function getThreshold(matrix: MatrixSeed, categoryId: number, level: LevelName): number {
  const value = matrix.thresholds[String(categoryId)]?.[level];
  if (typeof value !== 'number') {
    throw new Error(`Не найден порог категории ${categoryId} для уровня ${level}`);
  }
  return value;
}

export function getMinLevel(competence: MatrixCompetence): LevelName {
  for (const level of LEVEL_ORDER) {
    if (competenceHasLevel(competence, level)) return level;
  }
  return LEVEL_ORDER[0];
}
