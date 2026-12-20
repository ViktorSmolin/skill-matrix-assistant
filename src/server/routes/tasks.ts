import type { FastifyInstance } from 'fastify';
import { deleteTask, importTasks, loadTasks, type TaskCard } from '../../core/tasks/index.js';
import type { ServerConfig } from '../config.js';
import { HttpError } from '../errors.js';

/** Находит рабочую задачу по id; pet-задачи не возвращает. */
export function findWorkTask(tasks: TaskCard[], taskId: string): TaskCard | undefined {
  return tasks.find((task) => task.taskId === taskId && task.projectType === 'work');
}

function isImportPayload(input: unknown): boolean {
  if (Array.isArray(input)) return true;
  return Boolean(
    input &&
      typeof input === 'object' &&
      Array.isArray((input as { tasks?: unknown }).tasks),
  );
}

/** Регистрирует маршруты списка, детали, импорта и удаления рабочих задач. */
export function registerTaskRoutes(app: FastifyInstance, config: ServerConfig): void {
  app.get('/api/tasks', async () => {
    const { tasks } = loadTasks(config.dataDir);
    return { items: tasks.filter((task) => task.projectType === 'work') };
  });

  app.post('/api/tasks/import', async (request) => {
    const body = request.body;
    if (!isImportPayload(body)) {
      throw new HttpError(400, 'BAD_REQUEST', 'Ожидается массив задач или объект с полем tasks');
    }
    const now = config.now ? new Date(config.now) : new Date();
    return importTasks(body, { dataDir: config.dataDir, now: now.toISOString() });
  });

  app.get('/api/tasks/:taskId', async (request) => {
    const { taskId } = request.params as { taskId: string };
    const { tasks } = loadTasks(config.dataDir);
    const task = findWorkTask(tasks, taskId);
    if (!task) throw new HttpError(404, 'NOT_FOUND', `Рабочая задача ${taskId} не найдена`);
    return task;
  });

  app.delete('/api/tasks/:taskId', async (request) => {
    const { taskId } = request.params as { taskId: string };
    const { tasks } = loadTasks(config.dataDir);
    const task = findWorkTask(tasks, taskId);
    if (!task) throw new HttpError(404, 'NOT_FOUND', `Рабочая задача ${taskId} не найдена`);
    deleteTask(taskId, config.dataDir);
    return { taskId, deleted: true };
  });
}
