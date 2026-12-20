import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { deleteTask, getTasks, importTasks, type ImportSummary, type TaskCard } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { taskHash } from '../routing';
import { formatDate } from '../utils/format';

const MAX_IMPORT_BYTES = 1024 * 1024;

function isImportPayload(payload: unknown): boolean {
  if (Array.isArray(payload)) return true;
  return Boolean(
    payload &&
      typeof payload === 'object' &&
      Array.isArray((payload as { tasks?: unknown }).tasks),
  );
}

interface TaskListItemProps {
  task: TaskCard;
  deleting: boolean;
  onDelete: (task: TaskCard) => void;
}

function TaskListItem({ task, deleting, onDelete }: TaskListItemProps) {
  return (
    <article className="card task-card">
      <div className="task-card-main">
        <div>
          <a className="task-title" href={taskHash(task.taskId)}>
            {task.title}
          </a>
          <p className="muted">
            {task.taskId} · {task.project} · обновлена {formatDate(task.updatedAt)}
          </p>
        </div>
        <div className="actions">
          <a className="btn secondary" href={taskHash(task.taskId)}>
            Открыть
          </a>
          <button
            type="button"
            className="btn danger"
            onClick={() => onDelete(task)}
            disabled={deleting}
          >
            {deleting ? 'Удаляем…' : 'Удалить'}
          </button>
        </div>
      </div>
      <div className="badge-row">
        <span className="badge">{task.projectType}</span>
        {task.qualityFlags.hasAC && <span className="badge">Критерии приёмки ✓</span>}
        {task.qualityFlags.hasArtifacts && <span className="badge">Артефакты ✓</span>}
        {task.qualityFlags.secretsDetected && (
          <span className="badge badge-warning">Секреты замаскированы</span>
        )}
      </div>
    </article>
  );
}

/** Экран задач: список рабочих задач и inline-импорт JSON. */
export function TasksPage() {
  const resource = useAsyncResource((signal) => getTasks(signal), []);
  const importAbortRef = useRef<AbortController | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TaskCard | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function confirmDelete(): Promise<void> {
    if (!pendingDelete || deletingId) return;
    const task = pendingDelete;
    setDeleteError(null);
    setDeletingId(task.taskId);
    try {
      await deleteTask(task.taskId);
      setPendingDelete(null);
      resource.reload();
    } catch (error) {
      setPendingDelete(null);
      setDeleteError(
        error instanceof Error ? error.message : 'Не удалось удалить задачу. Попробуйте ещё раз.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(
    () => () => {
      importAbortRef.current?.abort();
    },
    [],
  );

  function openImportPanel(): void {
    setPanelOpen(true);
    setFormError(null);
    setSubmitError(null);
    setFileError(null);
  }

  function closeImportPanel(): void {
    setPanelOpen(false);
    setFormError(null);
    setSubmitError(null);
    setFileError(null);
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const input = event.currentTarget;
    const file = input.files?.[0];
    setFileError(null);
    input.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setFileError('Файл больше 1 МиБ. Разделите задачи на части и импортируйте по очереди.');
      return;
    }
    try {
      setJsonText(await file.text());
    } catch {
      setFileError('Не удалось прочитать файл. Выберите другой JSON-файл.');
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);
    setSubmitError(null);

    if (!jsonText.trim()) {
      setFormError('Вставьте JSON задач или выберите файл.');
      return;
    }
    if (new TextEncoder().encode(jsonText).length > MAX_IMPORT_BYTES) {
      setFormError('Текст больше 1 МиБ. Разделите задачи на части и импортируйте по очереди.');
      return;
    }

    let payload: unknown;
    try {
      payload = JSON.parse(jsonText);
    } catch {
      setFormError('Не удалось разобрать JSON. Проверьте синтаксис и попробуйте снова.');
      return;
    }
    if (!isImportPayload(payload)) {
      setFormError('Ожидается массив задач или объект с полем tasks.');
      return;
    }

    importAbortRef.current?.abort();
    const controller = new AbortController();
    importAbortRef.current = controller;
    setSubmitting(true);
    try {
      const result = await importTasks(payload, controller.signal);
      if (controller.signal.aborted) return;
      setSummary(result);
      setPanelOpen(false);
      setJsonText('');
      setFormError(null);
      setFileError(null);
      resource.reload();
    } catch (error) {
      if (controller.signal.aborted) return;
      setSubmitError(
        error instanceof Error ? error.message : 'Не удалось импортировать задачи. Попробуйте ещё раз.',
      );
    } finally {
      if (importAbortRef.current === controller) importAbortRef.current = null;
      if (!controller.signal.aborted) setSubmitting(false);
    }
  }

  if (resource.status === 'loading') return <LoadingState label="Загружаем задачи…" />;
  if (resource.status === 'error') {
    return <ErrorState message={resource.error.message} onRetry={resource.reload} />;
  }

  const tasks = resource.data.items;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Рабочие задачи</p>
          <h1>Задачи</h1>
        </div>
        {tasks.length > 0 && (
          <button type="button" className="btn primary" onClick={openImportPanel}>
            Импортировать задачи
          </button>
        )}
      </header>

      {summary && (
        <div className="alert alert-success" role="status">
          <div>
            <strong>
              Импортировано: {summary.imported}, обновлено: {summary.updated}, отклонено:{' '}
              {summary.rejected}
            </strong>
            {summary.rejectedTasks.length > 0 && (
              <ul className="compact-list">
                {summary.rejectedTasks.map((rejected, index) => (
                  <li key={`${rejected.taskId ?? 'task'}-${index}`}>
                    {rejected.taskId ? `${rejected.taskId}: ` : ''}
                    {rejected.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {deleteError && (
        <p className="alert alert-error" role="alert">
          {deleteError}
        </p>
      )}

      {panelOpen && (
        <section className="panel import-panel" aria-label="Импорт задач">
          <div className="panel-header">
            <h2>Импорт задач из JSON</h2>
            <button type="button" className="btn ghost" onClick={closeImportPanel}>
              Отмена
            </button>
          </div>
          <form className="form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="tasks-json">JSON задач</label>
              <textarea
                id="tasks-json"
                name="tasks-json"
                className={formError ? 'input error' : 'input'}
                rows={10}
                value={jsonText}
                onChange={(event) => setJsonText(event.target.value)}
                placeholder='Массив задач или объект { "tasks": [ ... ] }…'
                autoComplete="off"
                spellCheck={false}
                disabled={submitting}
                aria-describedby={formError ? 'tasks-json-error' : undefined}
              />
              {formError && (
                <p id="tasks-json-error" className="field-error" role="alert">
                  {formError}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="tasks-file">Или выберите файл .json (до 1 МиБ)</label>
              <input
                id="tasks-file"
                name="tasks-file"
                className="input file-input"
                type="file"
                accept=".json,application/json"
                onChange={(event) => void handleFileChange(event)}
                disabled={submitting}
              />
              {fileError && (
                <p className="field-error" role="alert">
                  {fileError}
                </p>
              )}
            </div>

            {submitError && (
              <p className="alert alert-error" role="alert">
                {submitError}
              </p>
            )}

            <div className="actions">
              <button type="submit" className="btn primary" disabled={submitting}>
                {submitting ? 'Импортируем…' : 'Импортировать'}
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={closeImportPanel}
                disabled={submitting}
              >
                Отмена
              </button>
            </div>
          </form>
        </section>
      )}

      {tasks.length === 0 ? (
        <EmptyState
          title="Рабочих задач пока нет"
          text="Импортируйте JSON, чтобы подобрать компетенции и собрать доказательства."
          action={
            <button type="button" className="btn primary" onClick={openImportPanel}>
              Импортировать задачи
            </button>
          }
        />
      ) : (
        <section className="section">
          <p className="muted">Найдено задач: {tasks.length}</p>
          <div className="task-list">
            {tasks.map((task) => (
              <TaskListItem
                key={task.taskId}
                task={task}
                deleting={deletingId === task.taskId}
                onDelete={setPendingDelete}
              />
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Удалить задачу?"
        message={
          pendingDelete
            ? `Задача ${pendingDelete.taskId} «${pendingDelete.title}» будет удалена. Действие нельзя отменить.`
            : ''
        }
        busy={deletingId !== null}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deletingId) setPendingDelete(null);
        }}
      />
    </div>
  );
}
