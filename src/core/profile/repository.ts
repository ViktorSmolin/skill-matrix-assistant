import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEVEL_ORDER, type GoalSeed, type ProfileSeed } from '../shared/index.js';

const PROJECT_ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));

export function resolveDataDir(dataDir?: string): string {
  if (dataDir) return path.resolve(dataDir);
  if (process.env.APP_DATA_DIR) return path.resolve(process.env.APP_DATA_DIR);
  return PROJECT_ROOT;
}

export function loadProfileSeed(dataDir?: string): ProfileSeed {
  const dir = resolveDataDir(dataDir);
  const filePath = path.join(dir, 'profile.seed.json');
  if (!fs.existsSync(filePath)) {
    throw new Error(`Не найден файл профиля: ${filePath}`);
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Некорректный формат профиля: ${filePath}`);
  }
  const data = raw as ProfileSeed;
  if (!Array.isArray(data.confirmed) || !Array.isArray(data.studying)) {
    throw new Error('В профиле должны быть массивы confirmed и studying');
  }
  if (data.approvedLevel !== null && data.approvedLevel !== undefined && typeof data.approvedLevel !== 'string') {
    throw new Error('В профиле approvedLevel должен быть строкой или null');
  }
  return {
    ...data,
    approvedLevel: data.approvedLevel ?? null,
    confirmed: data.confirmed,
    studying: data.studying,
  };
}

export function loadGoalSeed(dataDir?: string): GoalSeed {
  const dir = resolveDataDir(dataDir);
  const filePath = path.join(dir, 'goal.seed.json');
  if (!fs.existsSync(filePath)) {
    throw new Error(`Не найден файл цели: ${filePath}`);
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Некорректный формат цели: ${filePath}`);
  }
  const data = raw as GoalSeed;
  if (!data.targetLevel || !LEVEL_ORDER.includes(data.targetLevel)) {
    throw new Error(`Некорректный targetLevel в цели: ${String(data.targetLevel)}`);
  }
  return data;
}

export function loadProfileAndGoal(dataDir?: string): { profile: ProfileSeed; goal: GoalSeed } {
  return {
    profile: loadProfileSeed(dataDir),
    goal: loadGoalSeed(dataDir),
  };
}
