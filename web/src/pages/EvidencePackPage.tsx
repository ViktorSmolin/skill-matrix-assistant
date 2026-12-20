import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DownloadIcon from '@mui/icons-material/Download';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Chip,
  Link,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import {
  getEvidencePack,
  getEvidencePackMarkdown,
  getEvidencePlan,
  type EvidenceLink,
} from '../api';
import { ErrorState, LoadingState } from '../components/AsyncState';
import { VerdictBadge } from '../components/StatusBadge';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { taskHash } from '../routing';
import { fileSafeTaskId, formatConfidence, safeHttpUrl } from '../utils/format';

function LinkItem({ link }: { link: EvidenceLink }) {
  const safeUrl = safeHttpUrl(link.url);
  return (
    <ListItem disableGutters sx={{ py: 0.25 }}>
      {safeUrl ? (
        <Link
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, overflowWrap: 'anywhere' }}
        >
          {link.title} <OpenInNewIcon fontSize="inherit" />
        </Link>
      ) : (
        <Typography variant="body2">
          {link.title}{' '}
          <Typography component="span" color="text.secondary">
            {link.url} (ссылка недоступна)
          </Typography>
        </Typography>
      )}
    </ListItem>
  );
}

/** Экран пакета доказательств: комментарий, чек-лист, действия и скачивание. */
export function EvidencePackPage({
  taskId,
  competenceId,
}: {
  taskId: string;
  competenceId: number;
}) {
  const resource = useAsyncResource(async (signal) => {
    const [plan, pack] = await Promise.all([
      getEvidencePlan(taskId, competenceId, signal),
      getEvidencePack(taskId, competenceId, signal),
    ]);
    return { plan, pack };
  }, [taskId, competenceId]);

  const [downloading, setDownloading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    setActionError(null);
    setCopyStatus('idle');
  }, [taskId, competenceId]);

  if (resource.status === 'loading') return <LoadingState label="Загружаем пакет…" />;
  if (resource.status === 'error') {
    return (
      <ErrorState message={resource.error.message} onRetry={resource.reload}>
        <Button color="inherit" size="small" variant="outlined" startIcon={<ArrowBackIcon />} href={taskHash(taskId)}>
          К задаче
        </Button>
      </ErrorState>
    );
  }

  const { plan, pack } = resource.data;

  async function handleDownload(): Promise<void> {
    if (downloading) return;
    setDownloading(true);
    setActionError(null);
    try {
      const markdown = await getEvidencePackMarkdown(taskId, competenceId);
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `pack-${fileSafeTaskId(taskId)}-${competenceId}.md`;
      anchor.rel = 'noopener';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setActionError('Не удалось скачать пакет. Попробуйте ещё раз.');
    } finally {
      setDownloading(false);
    }
  }

  async function handleCopy(): Promise<void> {
    if (!pack.defenseComment.trim()) return;
    if (!navigator.clipboard?.writeText) {
      setCopyStatus('error');
      return;
    }
    try {
      await navigator.clipboard.writeText(pack.defenseComment);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  return (
    <Stack spacing={3}>
      <Breadcrumbs aria-label="Хлебные крошки">
        <Link href="#/tasks" color="inherit" underline="hover">
          Задачи
        </Link>
        <Link href={taskHash(taskId)} color="inherit" underline="hover">
          {taskId}
        </Link>
        <Typography color="text.primary">{pack.competenceId}</Typography>
      </Breadcrumbs>

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'flex-start' } }}
      >
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
            Пакет доказательств
          </Typography>
          <Typography variant="h1">
            {pack.competenceId} · {pack.competenceName}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Задача {pack.taskId} · уровень: {pack.level || '—'} · матрица: {pack.matrixVersion} ·
            критерии: {pack.criteriaVersion}
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
            <VerdictBadge verdict={plan.verdict} />
            <Chip size="small" label={`Уверенность: ${formatConfidence(plan.confidence)}`} />
          </Stack>
        </Box>

        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            startIcon={<DownloadIcon />}
            onClick={() => void handleDownload()}
            disabled={downloading}
          >
            {downloading ? 'Готовим файл...' : 'Скачать Markdown'}
          </Button>
          <Button
            variant="outlined"
            startIcon={<ContentCopyIcon />}
            onClick={() => void handleCopy()}
            disabled={!pack.defenseComment.trim()}
          >
            Скопировать комментарий
          </Button>
          <Button variant="text" color="inherit" startIcon={<ArrowBackIcon />} href={taskHash(taskId)}>
            К задаче
          </Button>
        </Stack>
      </Stack>

      {actionError && <Alert severity="error">{actionError}</Alert>}
      {copyStatus === 'copied' && <Alert severity="success">Скопировано</Alert>}
      {copyStatus === 'error' && (
        <Alert severity="error">Не удалось скопировать. Выделите текст вручную.</Alert>
      )}

      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Stack spacing={1.5}>
          <Typography variant="h2">Комментарий к защите</Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {pack.defenseComment}
          </Typography>
        </Stack>
      </Paper>

      <Box component="section">
        <Stack spacing={1.5}>
          <Typography variant="h2">Чек-лист критериев</Typography>
          <Stack spacing={1}>
            {pack.criteriaChecklist.map((item, index) => (
              <Paper key={`${item.item}-${index}`} variant="outlined" sx={{ p: 1.5 }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
                  <Chip
                    size="small"
                    color={item.status === 'done' ? 'success' : 'warning'}
                    label={item.status === 'done' ? 'подтверждено' : 'не подтверждено'}
                    sx={{ alignSelf: 'flex-start' }}
                  />
                  <Box>
                    <Typography>{item.item}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                      {item.evidence}
                    </Typography>
                  </Box>
                </Stack>
              </Paper>
            ))}
          </Stack>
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
            <Typography variant="h2">Что добрать</Typography>
            {plan.actions.length > 0 ? (
              <List dense disablePadding>
                {plan.actions.map((action, index) => (
                  <ListItem key={`${action.action}-${index}`} disableGutters alignItems="flex-start">
                    <ListItemText
                      primary={action.action}
                      secondary={`Ожидаемый артефакт: ${action.expectedArtifact}`}
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography color="text.secondary">Пробелов нет — пакет готов к проверке.</Typography>
            )}
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Stack spacing={1.5}>
            <Typography variant="h2">Файлы и ссылки</Typography>
            <Typography variant="h3">Файлы</Typography>
            {pack.files.length > 0 ? (
              <List dense disablePadding>
                {pack.files.map((file, index) => (
                  <ListItem key={`${file.name}-${index}`} disableGutters>
                    <ListItemText primary={file.name} secondary={file.type} />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography color="text.secondary">Файлы не указаны.</Typography>
            )}
            <Typography variant="h3">Ссылки</Typography>
            {pack.links.length > 0 ? (
              <List dense disablePadding>
                {pack.links.map((link, index) => (
                  <LinkItem key={`${link.url}-${index}`} link={link} />
                ))}
              </List>
            ) : (
              <Typography color="text.secondary">Ссылки не указаны.</Typography>
            )}
          </Stack>
        </Paper>
      </Box>

      <Accordion variant="outlined" disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>Вопросы проверяющему</Typography>
        </AccordionSummary>
        <AccordionDetails>
          {pack.questionsForApprover.length > 0 ? (
            <List dense disablePadding>
              {pack.questionsForApprover.map((question) => (
                <ListItem key={question} disableGutters>
                  <ListItemText primary={question} />
                </ListItem>
              ))}
            </List>
          ) : (
            <Typography color="text.secondary">Вопросов нет.</Typography>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion variant="outlined" disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>История</Typography>
        </AccordionSummary>
        <AccordionDetails>
          {pack.history.length > 0 ? (
            <List dense disablePadding>
              {pack.history.map((entry) => (
                <ListItem key={entry} disableGutters>
                  <ListItemText primary={entry} />
                </ListItem>
              ))}
            </List>
          ) : (
            <Typography color="text.secondary">Сформирован черновик пакета.</Typography>
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion variant="outlined" disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>Источник критерия</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={1}>
            <Box>
              <Typography variant="subtitle2" color="text.secondary">
                Описание
              </Typography>
              <Typography>{pack.source.description || '—'}</Typography>
            </Box>
            <Box>
              <Typography variant="subtitle2" color="text.secondary">
                Контрольно-оценочные средства
              </Typography>
              <Typography>{pack.source.controlEvaluationTools || '—'}</Typography>
            </Box>
            <Box>
              <Typography variant="subtitle2" color="text.secondary">
                Индикатор
              </Typography>
              <Typography>{pack.source.indicator || '—'}</Typography>
            </Box>
          </Stack>
        </AccordionDetails>
      </Accordion>
    </Stack>
  );
}
