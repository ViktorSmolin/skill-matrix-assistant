import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));

export interface Artifact {
  type: string;
  url?: string;
  label?: string;
  summary?: string;
}

export interface TaskCard {
  taskId: string;
  source: string;
  project: string;
  projectType: 'work' | 'pet' | 'unknown';
  title: string;
  description: string;
  acceptanceCriteria: string[];
  url?: string;
  artifacts: Artifact[];
  rawText: string;
  qualityFlags: { hasAC: boolean; hasArtifacts: boolean; secretsDetected: boolean };
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskStoreFile {
  schemaVersion: string;
  tasks: TaskCard[];
}

export function resolveDataDir(dataDir?: string): string {
  if (dataDir) return path.resolve(dataDir);
  if (process.env.APP_DATA_DIR) return path.resolve(process.env.APP_DATA_DIR);
  return PROJECT_ROOT;
}

export function resolveTasksPath(dataDir?: string): string {
  return path.join(resolveDataDir(dataDir), 'tasks.seed.json');
}

export function loadTasks(dataDir?: string): TaskStoreFile {
  const filePath = resolveTasksPath(dataDir);
  if (!fs.existsSync(filePath)) return { schemaVersion: '1.0.0', tasks: [] };
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
  if (!raw || typeof raw !== 'object') throw new Error(`Некорректный формат хранилища задач: ${filePath}`);
  const store = raw as TaskStoreFile;
  if (!Array.isArray(store.tasks)) throw new Error('В хранилище задач отсутствует массив tasks');
  return { schemaVersion: store.schemaVersion || '1.0.0', tasks: store.tasks };
}

export function saveTasks(tasks: TaskCard[], dataDir?: string): void {
  const filePath = resolveTasksPath(dataDir);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify({ schemaVersion: '1.0.0', tasks }, null, 2) + '\n', 'utf8');
}

/** Удаляет задачу по id из хранилища; возвращает true, если задача была найдена. */
export function deleteTask(taskId: string, dataDir?: string): boolean {
  const store = loadTasks(dataDir);
  const index = store.tasks.findIndex((task) => task.taskId === taskId);
  if (index === -1) return false;
  store.tasks.splice(index, 1);
  saveTasks(store.tasks, dataDir);
  return true;
}
