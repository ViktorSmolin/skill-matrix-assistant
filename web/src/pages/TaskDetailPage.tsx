import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DeleteIcon from '@mui/icons-material/Delete';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  Chip,
  Link,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { deleteTask, getTask, getTaskMatches, type Artifact } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { VerdictBadge } from '../components/StatusBadge';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { evidenceHash } from '../routing';
import { formatConfidence, formatDate, safeHttpUrl } from '../utils/format';

function ArtifactItem({ artifact }: { artifact: Artifact }) {
  const safeUrl = safeHttpUrl(artifact.url);
  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Typography sx={{ fontWeight: 600 }}>
        {artifact.label || artifact.type}{' '}
        <Typography component="span" variant="body2" color="text.secondary">
          ({artifact.type})
        </Typography>
      </Typography>
      {artifact.summary && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {artifact.summary}
        </Typography>
      )}
      {artifact.url &&
        (safeUrl ? (
          <Link
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="body2"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 0.5, overflowWrap: 'anywhere' }}
          >
            {artifact.url} <OpenInNewIcon fontSize="inherit" />
          </Link>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {artifact.url} (ссылка недоступна)
          </Typography>
        ))}
    </Paper>
  );
}

/** Экран задачи: метаданные, матчи и переход к пакету доказательств. */
export function TaskDetailPage({ taskId }: { taskId: string }) {
  const resource = useAsyncResource(async (signal) => {
    const [task, matches] = await Promise.all([
      getTask(taskId, signal),
      getTaskMatches(taskId, signal),
    ]);
    return { task, matches };
  }, [taskId]);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (resource.status === 'loading') return <LoadingState label="Загружаем задачу и матчи…" />;
  if (resource.status === 'error') {
    return (
      <ErrorState message={resource.error.message} onRetry={resource.reload}>
        <Button color="inherit" size="small" variant="outlined" startIcon={<ArrowBackIcon />} href="#/tasks">
          К задачам
        </Button>
      </ErrorState>
    );
  }

  const { task, matches } = resource.data;
  const safeTaskUrl = safeHttpUrl(task.url);

  async function handleDelete(): Promise<void> {
    if (deleting) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteTask(task.taskId);
      setConfirmDeleteOpen(false);
      window.location.hash = '#/tasks';
    } catch (error) {
      setConfirmDeleteOpen(false);
      setDeleteError(
        error instanceof Error ? error.message : 'Не удалось удалить задачу. Попробуйте ещё раз.',
      );
      setDeleting(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Breadcrumbs aria-label="Хлебные крошки">
        <Link href="#/tasks" color="inherit" underline="hover">
          Задачи
        </Link>
        <Typography color="text.primary">{task.taskId}</Typography>
      </Breadcrumbs>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'flex-start' } }}
      >
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: 1 }}>
            {task.taskId}
          </Typography>
          <Typography variant="h1">{task.title}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {task.project} · source: {task.source} · обновлена {formatDate(task.updatedAt)}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button variant="outlined" color="inherit" startIcon={<ArrowBackIcon />} href="#/tasks">
            К задачам
          </Button>
          <Button
            variant="outlined"
            color="error"
            startIcon={<DeleteIcon />}
            onClick={() => setConfirmDeleteOpen(true)}
            disabled={deleting}
          >
            Удалить задачу
          </Button>
        </Stack>
      </Stack>

      {deleteError && <Alert severity="error">{deleteError}</Alert>}

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Chip size="small" label={task.projectType} />
        {task.qualityFlags.hasAC ? (
          <Chip size="small" label="Критерии приёмки ✓" />
        ) : (
          <Chip size="small" color="warning" variant="outlined" label="Критерии приёмки не указаны" />
        )}
        {task.qualityFlags.hasArtifacts ? (
          <Chip size="small" label="Артефакты ✓" />
        ) : (
          <Chip size="small" color="warning" variant="outlined" label="Артефакты не указаны" />
        )}
        {task.qualityFlags.secretsDetected && (
          <Chip size="small" color="warning" label="Секреты замаскированы" />
        )}
      </Stack>

      {task.qualityFlags.secretsDetected && (
        <Alert severity="warning">В тексте задачи обнаружены и замаскированы секреты.</Alert>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Удалить задачу?"
        message={`Задача ${task.taskId} «${task.title}» будет удалена. Действие нельзя отменить.`}
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          if (!deleting) setConfirmDeleteOpen(false);
        }}
      />

      <Box component="section" aria-labelledby="matches-heading">
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Typography id="matches-heading" variant="h2">
              Подходящие компетенции
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Найдено: {matches.length}
            </Typography>
          </Stack>

          {matches.length === 0 ? (
            <EmptyState
              title="Подходящих компетенций не найдено"
              text="Проверьте описание задачи и артефакты. Можно вернуться к списку задач."
              action={
                <Button variant="outlined" startIcon={<ArrowBackIcon />} href="#/tasks">
                  К задачам
                </Button>
              }
            />
          ) : (
            <Stack spacing={1.5}>
              {matches.map((match, index) => {
                const isPrimary = index === 0;
                return (
                  <Card
                    key={match.competenceId}
                    variant="outlined"
                    sx={isPrimary ? { borderColor: 'primary.main', boxShadow: 2 } : undefined}
                  >
                    <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'flex-start' } }}
                      >
                        <Box>
                          <Typography variant="h3">
                            {match.competenceId} · {match.competenceName}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                            Уверенность: {formatConfidence(match.confidence)} · матрица:{' '}
                            {match.matrixVersion}
                          </Typography>
                        </Box>
                        <VerdictBadge verdict={match.verdict} />
                      </Stack>

                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                          gap: 2,
                        }}
                      >
                        <Box>
                          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>
                            Уже есть
                          </Typography>
                          {match.matchedCriteria.length > 0 ? (
                            <List dense disablePadding>
                              {match.matchedCriteria.map((item) => (
                                <ListItem key={item} disableGutters sx={{ py: 0.15 }}>
                                  <ListItemText primary={item} />
                                </ListItem>
                              ))}
                            </List>
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              Подтверждённых критериев пока нет.
                            </Typography>
                          )}
                        </Box>
                        <Box>
                          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>
                            Не хватает
                          </Typography>
                          {match.missingEvidence.length > 0 ? (
                            <List dense disablePadding>
                              {match.missingEvidence.map((item) => (
                                <ListItem key={item} disableGutters sx={{ py: 0.15 }}>
                                  <ListItemText primary={item} />
                                </ListItem>
                              ))}
                            </List>
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              Пробелов не найдено.
                            </Typography>
                          )}
                        </Box>
                      </Box>

                      {match.evidenceQuotes.length > 0 && (
                        <Box sx={{ borderLeft: 3, borderColor: 'divider', pl: 1.5 }}>
                          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>
                            Цитаты из задачи
                          </Typography>
                          <List dense disablePadding>
                            {match.evidenceQuotes.map((quote) => (
                              <ListItem key={quote} disableGutters sx={{ py: 0.15 }}>
                                <ListItemText primary={quote} />
                              </ListItem>
                            ))}
                          </List>
                        </Box>
                      )}

                      <Box sx={{ pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
                        <Button
                          variant={isPrimary ? 'contained' : 'outlined'}
                          href={evidenceHash(task.taskId, match.competenceId)}
                        >
                          {isPrimary ? 'Открыть пакет доказательств' : 'Открыть пакет'}
                        </Button>
                      </Box>
                    </CardContent>
                  </Card>
                );
              })}
            </Stack>
          )}
        </Stack>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
          gap: 2,
        }}
      >
        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Stack spacing={1.5}>
            <Typography variant="h2">Описание задачи</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {task.description || 'Описание не заполнено.'}
            </Typography>
            {safeTaskUrl && (
              <Link href={safeTaskUrl} target="_blank" rel="noopener noreferrer">
                Ссылка на задачу
              </Link>
            )}
            <Typography variant="h3">Критерии приёмки</Typography>
            {task.acceptanceCriteria.length > 0 ? (
              <List dense disablePadding>
                {task.acceptanceCriteria.map((item) => (
                  <ListItem key={item} disableGutters sx={{ py: 0.15 }}>
                    <ListItemText primary={item} />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography color="text.secondary">Критерии приёмки не указаны.</Typography>
            )}
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Stack spacing={1.5}>
            <Typography variant="h2">Артефакты</Typography>
            {task.artifacts.length > 0 ? (
              <Stack spacing={1}>
                {task.artifacts.map((artifact, index) => (
                  <ArtifactItem key={`${artifact.type}-${artifact.label ?? index}`} artifact={artifact} />
                ))}
              </Stack>
            ) : (
              <Typography color="text.secondary">Артефакты не указаны.</Typography>
            )}
          </Stack>
        </Paper>
      </Box>
    </Stack>
  );
}
