import { importTasksFromFile, loadTasks } from '../core/tasks/index.js';

export function runTaskCommand(args: string[]): void {
  const sub = args[0];
  if (sub === 'import') {
    const fileIndex = args.indexOf('--file');
    const file = fileIndex >= 0 ? args[fileIndex + 1] : undefined;
    if (!file) {
      console.error('Использование: task import --file <path>');
      process.exit(1);
    }
    const summary = importTasksFromFile(file);
    console.log(`Импортировано: ${summary.imported}, обновлено: ${summary.updated}, отклонено: ${summary.rejected}`);
    for (const rejected of summary.rejectedTasks) {
      console.log(`- отклонено ${rejected.taskId ?? '(без id)'}: ${rejected.reason}`);
    }
    return;
  }
  if (sub === 'list') {
    const { tasks } = loadTasks();
    const workTasks = tasks.filter((t) => t.projectType === 'work');
    if (workTasks.length === 0) {
      console.log('Задач нет. Добавьте через: task import --file <path>');
      return;
    }
    for (const task of workTasks) {
      console.log(`${task.taskId} — ${task.title} [${task.projectType}, артефактов: ${task.artifacts.length}]`);
    }
    return;
  }
  console.error('Использование: task <import --file <path> | list>');
  process.exit(1);
}
