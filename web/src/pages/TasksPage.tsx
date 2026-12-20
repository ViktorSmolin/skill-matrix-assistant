import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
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
    <Card variant="outlined">
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'flex-start' } }}
        >
          <Box>
            <Typography
              component="a"
              href={taskHash(task.taskId)}
              variant="h3"
              sx={{ color: 'primary.main', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
            >
              {task.title}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {task.taskId} · {task.project} · обновлена {formatDate(task.updatedAt)}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button size="small" variant="outlined" href={taskHash(task.taskId)}>
              Открыть
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<EditIcon />}
              onClick={() => onEdit(task)}
              disabled={deleting}
            >
              Редактировать
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="error"
              startIcon={<DeleteIcon />}
              onClick={() => onDelete(task)}
              disabled={deleting}
            >
              {deleting ? 'Удаляем…' : 'Удалить'}
            </Button>
          </Stack>
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Chip size="small" label={task.projectType} />
          {task.qualityFlags.hasAC && <Chip size="small" label="Критерии приёмки ✓" />}
          {task.qualityFlags.hasArtifacts && <Chip size="small" label="Артефакты ✓" />}
          {task.qualityFlags.secretsDetected && (
            <Chip size="small" color="warning" label="Секреты замаскированы" />
          )}
        </Stack>
      </CardContent>
    </Card>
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
    <Stack spacing={2.5}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'flex-start' } }}
      >
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
            Рабочие задачи
          </Typography>
          <Typography variant="h1">Задачи</Typography>
        </Box>
        {tasks.length > 0 && (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={openJsonPanel}>
              Импорт JSON
            </Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={openNewTaskForm}>
              Добавить задачу
            </Button>
          </Stack>
        )}
      </Stack>

      {summary && (
        <Alert severity="success">
          <Typography sx={{ fontWeight: 600 }}>
            Импортировано: {summary.imported}, обновлено: {summary.updated}, отклонено:{' '}
            {summary.rejected}
          </Typography>
          {summary.rejectedTasks.length > 0 && (
            <List dense disablePadding sx={{ mt: 0.5 }}>
              {summary.rejectedTasks.map((rejected, index) => (
                <ListItem key={`${rejected.taskId ?? 'task'}-${index}`} disableGutters>
                  <ListItemText
                    primary={`${rejected.taskId ? `${rejected.taskId}: ` : ''}${rejected.reason}`}
                  />
                </ListItem>
              ))}
            </List>
          )}
        </Alert>
      )}

      {deleteError && <Alert severity="error">{deleteError}</Alert>}

      {panelMode === 'task' && (
        <Paper variant="outlined" sx={{ p: 2.5 }} aria-label={editingTaskId ? 'Редактирование задачи' : 'Новая задача'}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h2">{editingTaskId ? 'Редактировать задачу' : 'Новая задача'}</Typography>
              <Button variant="text" color="inherit" onClick={closePanel} disabled={submitting}>
                Отмена
              </Button>
            </Stack>
            <Box component="form" onSubmit={handleTaskSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                <TextField
                  label="Номер задачи *"
                  value={taskForm.taskId}
                  onChange={(event) => updateTaskField('taskId', event.target.value)}
                  placeholder="AB#12345"
                  disabled={submitting}
                  fullWidth
                  slotProps={{ htmlInput: { readOnly: editingTaskId !== null } }}
                  helperText={
                    editingTaskId
                      ? 'Номер при редактировании не меняется.'
                      : 'Уникальный номер задачи, например AB#12345.'
                  }
                />
                <TextField
                  label="Проект *"
                  value={taskForm.project}
                  onChange={(event) => updateTaskField('project', event.target.value)}
                  placeholder="PRG.FRNT"
                  disabled={submitting}
                  fullWidth
                />
              </Box>

              <TextField
                label="Название *"
                value={taskForm.title}
                onChange={(event) => updateTaskField('title', event.target.value)}
                placeholder="Коротко: что это за задача"
                disabled={submitting}
                fullWidth
              />

              <TextField
                label="Что сделано *"
                value={taskForm.description}
                onChange={(event) => updateTaskField('description', event.target.value)}
                placeholder="Опиши действия и результат: что реализовал, какие проверки прошёл, какие ссылки приложил."
                disabled={submitting}
                fullWidth
                multiline
                minRows={5}
                helperText="По этому описанию подбираются компетенции — пиши конкретные действия и результат."
              />

              <TextField
                label="Критерии приёмки"
                value={taskForm.acceptanceCriteria}
                onChange={(event) => updateTaskField('acceptanceCriteria', event.target.value)}
                placeholder={'По одному критерию на строке\nНапример: добавлены тесты на новый сценарий'}
                disabled={submitting}
                fullWidth
                multiline
                minRows={3}
                helperText="Каждый критерий с новой строки."
              />

              <TextField
                label="Ссылка на задачу"
                value={taskForm.taskUrl}
                onChange={(event) => updateTaskField('taskUrl', event.target.value)}
                placeholder="https://..."
                disabled={submitting}
                fullWidth
              />

              <TextField
                label="Артефакты"
                value={taskForm.artifactsText}
                onChange={(event) => updateTaskField('artifactsText', event.target.value)}
                placeholder="pr | https://example.com/pr/123 | Pull request"
                disabled={submitting}
                fullWidth
                multiline
                minRows={3}
                helperText="По одному на строке: тип | ссылка | подпись. Можно просто ссылку."
              />

              {taskFormError && <Alert severity="error">{taskFormError}</Alert>}
              {submitError && <Alert severity="error">{submitError}</Alert>}

              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Button type="submit" variant="contained" disabled={submitting}>
                  {submitting
                    ? 'Сохраняем…'
                    : editingTaskId
                      ? 'Сохранить изменения'
                      : 'Сохранить задачу'}
                </Button>
                <Button variant="outlined" color="inherit" onClick={closePanel} disabled={submitting}>
                  Отмена
                </Button>
              </Stack>
            </Box>
          </Stack>
        </Paper>
      )}

      {panelMode === 'json' && (
        <Paper variant="outlined" sx={{ p: 2.5 }} aria-label="Импорт задач">
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h2">Импорт задач из JSON</Typography>
              <Button variant="text" color="inherit" onClick={closePanel} disabled={submitting}>
                Отмена
              </Button>
            </Stack>
            <Box component="form" onSubmit={handleJsonSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                label="JSON задач"
                value={jsonText}
                onChange={(event) => setJsonText(event.target.value)}
                placeholder='Массив задач или объект { "tasks": [ ... ] }…'
                disabled={submitting}
                fullWidth
                multiline
                minRows={10}
                error={Boolean(formError)}
                helperText={formError ?? undefined}
                slotProps={{ htmlInput: { autoComplete: 'off', spellCheck: false } }}
              />

              <Box>
                <Button variant="outlined" component="label" startIcon={<UploadFileIcon />} disabled={submitting}>
                  Выбрать файл .json (до 1 МиБ)
                  <input
                    hidden
                    type="file"
                    accept=".json,application/json"
                    aria-label="Выбрать файл .json"
                    onChange={(event) => void handleFileChange(event)}
                  />
                </Button>
                {fileError && (
                  <Alert severity="error" sx={{ mt: 1 }}>
                    {fileError}
                  </Alert>
                )}
              </Box>

              {submitError && <Alert severity="error">{submitError}</Alert>}

              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Button type="submit" variant="contained" disabled={submitting}>
                  {submitting ? 'Импортируем…' : 'Импортировать'}
                </Button>
                <Button variant="outlined" color="inherit" onClick={closePanel} disabled={submitting}>
                  Отмена
                </Button>
              </Stack>
            </Box>
          </Stack>
        </Paper>
      )}

      {tasks.length === 0 ? (
        panelMode === null && (
          <EmptyState
            title="Рабочих задач пока нет"
            text="Добавьте рабочую задачу в форме или импортируйте JSON, чтобы подобрать компетенции."
            action={
              <>
                <Button variant="contained" startIcon={<AddIcon />} onClick={openNewTaskForm}>
                  Добавить задачу
                </Button>
                <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={openJsonPanel}>
                  Импортировать JSON
                </Button>
              </>
            }
          />
        )
      ) : (
        <Stack spacing={1.5}>
          <Typography variant="body2" color="text.secondary">
            Найдено задач: {tasks.length}
          </Typography>
          <Stack spacing={1.5}>
            {tasks.map((task) => (
              <TaskListItem
                key={task.taskId}
                task={task}
                deleting={deletingId === task.taskId}
                onEdit={openEditTaskForm}
                onDelete={setPendingDelete}
              />
            ))}
          </Stack>
        </Stack>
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
    </Stack>
  );
}
