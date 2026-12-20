import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { deleteTask, getTasks, importTasks, type ImportSummary, type TaskCard } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { taskHash } from '../routing';
import { formatDate } from '../utils/format';
import {
  buildTaskPayload,
  EMPTY_TASK_FORM,
  formatArtifactLines,
  type TaskFormFields,
} from '../utils/taskForm';

const MAX_IMPORT_BYTES = 1024 * 1024;
type PanelMode = 'task' | 'json' | null;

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
  onEdit: (task: TaskCard) => void;
  onDelete: (task: TaskCard) => void;
}

function TaskListItem({ task, deleting, onEdit, onDelete }: TaskListItemProps) {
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
            className="btn secondary"
            onClick={() => onEdit(task)}
            disabled={deleting}
          >
            Редактировать
          </button>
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

/** Экран задач: список, форма новой/текущей задачи, JSON-импорт и удаление. */
export function TasksPage() {
  const resource = useAsyncResource((signal) => getTasks(signal), []);
  const importAbortRef = useRef<AbortController | null>(null);
  const [panelMode, setPanelMode] = useState<PanelMode>(null);
  const [taskForm, setTaskForm] = useState<TaskFormFields>(EMPTY_TASK_FORM);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskFormError, setTaskFormError] = useState<string | null>(null);
  const [jsonText, setJsonText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TaskCard | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(
    () => () => {
      importAbortRef.current?.abort();
    },
    [],
  );

  function clearPanelErrors(): void {
    setFormError(null);
    setTaskFormError(null);
    setSubmitError(null);
    setFileError(null);
  }

  function openNewTaskForm(): void {
    clearPanelErrors();
    setTaskForm(EMPTY_TASK_FORM);
    setEditingTaskId(null);
    setPanelMode('task');
  }

  function openEditTaskForm(task: TaskCard): void {
    clearPanelErrors();
    setTaskForm({
      taskId: task.taskId,
      project: task.project,
      title: task.title,
      description: task.description,
      acceptanceCriteria: task.acceptanceCriteria.join('\n'),
      taskUrl: task.url ?? '',
      artifactsText: formatArtifactLines(task.artifacts),
    });
    setEditingTaskId(task.taskId);
    setPanelMode('task');
  }

  function openJsonPanel(): void {
    clearPanelErrors();
    setPanelMode('json');
  }

  function closePanel(): void {
    if (submitting) return;
    setPanelMode(null);
    clearPanelErrors();
  }

  function updateTaskField<K extends keyof TaskFormFields>(field: K, value: TaskFormFields[K]): void {
    setTaskForm((previous) => ({ ...previous, [field]: value }));
    setTaskFormError(null);
  }

  async function submitPayload(payload: unknown): Promise<void> {
    importAbortRef.current?.abort();
    const controller = new AbortController();
    importAbortRef.current = controller;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await importTasks(payload, controller.signal);
      if (controller.signal.aborted) return;
      setSummary(result);
      setPanelMode(null);
      setJsonText('');
      setTaskForm(EMPTY_TASK_FORM);
      setEditingTaskId(null);
      clearPanelErrors();
      resource.reload();
    } catch (error) {
      if (controller.signal.aborted) return;
      setSubmitError(
        error instanceof Error ? error.message : 'Не удалось сохранить задачи. Попробуйте ещё раз.',
      );
    } finally {
      if (importAbortRef.current === controller) importAbortRef.current = null;
      if (!controller.signal.aborted) setSubmitting(false);
    }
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

  async function handleJsonSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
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
    await submitPayload(payload);
  }

  async function handleTaskSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    setTaskFormError(null);
    setSubmitError(null);
    const result = buildTaskPayload(taskForm);
    if (result.error || !result.payload) {
      setTaskFormError(result.error ?? 'Проверьте заполнение полей.');
      return;
    }
    await submitPayload(result.payload);
  }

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
          <div className="actions">
            <button type="button" className="btn secondary" onClick={openJsonPanel}>
              Импорт JSON
            </button>
            <button type="button" className="btn primary" onClick={openNewTaskForm}>
              Добавить задачу
            </button>
          </div>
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

      {panelMode === 'task' && (
        <section
          className="panel import-panel"
          aria-label={editingTaskId ? 'Редактирование задачи' : 'Новая задача'}
        >
          <div className="panel-header">
            <h2>{editingTaskId ? 'Редактировать задачу' : 'Новая задача'}</h2>
            <button type="button" className="btn ghost" onClick={closePanel} disabled={submitting}>
              Отмена
            </button>
          </div>
          <form className="form" onSubmit={handleTaskSubmit} noValidate>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="task-id">Номер задачи *</label>
                <input
                  id="task-id"
                  name="task-id"
                  className="input"
                  value={taskForm.taskId}
                  onChange={(event) => updateTaskField('taskId', event.target.value)}
                  placeholder="AB#12345"
                  autoComplete="off"
                  readOnly={editingTaskId !== null}
                  disabled={submitting}
                  aria-describedby="task-id-hint"
                />
                <p id="task-id-hint" className="field-hint">
                  {editingTaskId
                    ? 'Номер при редактировании не меняется.'
                    : 'Уникальный номер задачи, например AB#12345.'}
                </p>
              </div>
              <div className="field">
                <label htmlFor="task-project">Проект *</label>
                <input
                  id="task-project"
                  name="task-project"
                  className="input"
                  value={taskForm.project}
                  onChange={(event) => updateTaskField('project', event.target.value)}
                  placeholder="PRG.FRNT"
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="task-title">Название *</label>
              <input
                id="task-title"
                name="task-title"
                className="input"
                value={taskForm.title}
                onChange={(event) => updateTaskField('title', event.target.value)}
                placeholder="Коротко: что это за задача"
                disabled={submitting}
              />
            </div>

            <div className="field">
              <label htmlFor="task-description">Что сделано *</label>
              <textarea
                id="task-description"
                name="task-description"
                className="input"
                rows={5}
                value={taskForm.description}
                onChange={(event) => updateTaskField('description', event.target.value)}
                placeholder="Опиши действия и результат: что реализовал, какие проверки прошёл, какие ссылки приложил."
                disabled={submitting}
                aria-describedby="task-description-hint"
              />
              <p id="task-description-hint" className="field-hint">
                По этому описанию подбираются компетенции — пиши конкретные действия и результат.
              </p>
            </div>

            <div className="field">
              <label htmlFor="task-acceptance">Критерии приёмки</label>
              <textarea
                id="task-acceptance"
                name="task-acceptance"
                className="input"
                rows={3}
                value={taskForm.acceptanceCriteria}
                onChange={(event) => updateTaskField('acceptanceCriteria', event.target.value)}
                placeholder={'По одному критерию на строке\nНапример: добавлены тесты на новый сценарий'}
                disabled={submitting}
                aria-describedby="task-acceptance-hint"
              />
              <p id="task-acceptance-hint" className="field-hint">
                Каждый критерий с новой строки.
              </p>
            </div>

            <div className="field">
              <label htmlFor="task-url">Ссылка на задачу</label>
              <input
                id="task-url"
                name="task-url"
                className="input"
                value={taskForm.taskUrl}
                onChange={(event) => updateTaskField('taskUrl', event.target.value)}
                placeholder="https://..."
                disabled={submitting}
              />
            </div>

            <div className="field">
              <label htmlFor="task-artifacts">Артефакты</label>
              <textarea
                id="task-artifacts"
                name="task-artifacts"
                className="input"
                rows={3}
                value={taskForm.artifactsText}
                onChange={(event) => updateTaskField('artifactsText', event.target.value)}
                placeholder={'pr | https://example.com/pr/123 | Pull request'}
                disabled={submitting}
                aria-describedby="task-artifacts-hint"
              />
              <p id="task-artifacts-hint" className="field-hint">
                По одному на строке: тип | ссылка | подпись. Можно просто ссылку.
              </p>
            </div>

            {taskFormError && (
              <p className="field-error" role="alert">
                {taskFormError}
              </p>
            )}
            {submitError && (
              <p className="alert alert-error" role="alert">
                {submitError}
              </p>
            )}

            <div className="actions">
              <button type="submit" className="btn primary" disabled={submitting}>
                {submitting
                  ? 'Сохраняем…'
                  : editingTaskId
                    ? 'Сохранить изменения'
                    : 'Сохранить задачу'}
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={closePanel}
                disabled={submitting}
              >
                Отмена
              </button>
            </div>
          </form>
        </section>
      )}

      {panelMode === 'json' && (
        <section className="panel import-panel" aria-label="Импорт задач">
          <div className="panel-header">
            <h2>Импорт задач из JSON</h2>
            <button type="button" className="btn ghost" onClick={closePanel} disabled={submitting}>
              Отмена
            </button>
          </div>
          <form className="form" onSubmit={handleJsonSubmit} noValidate>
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
                onClick={closePanel}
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
          text="Добавьте рабочую задачу в форме или импортируйте JSON, чтобы подобрать компетенции."
          action={
            <>
              <button type="button" className="btn primary" onClick={openNewTaskForm}>
                Добавить задачу
              </button>
              <button type="button" className="btn secondary" onClick={openJsonPanel}>
                Импортировать JSON
              </button>
            </>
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
                onEdit={openEditTaskForm}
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
