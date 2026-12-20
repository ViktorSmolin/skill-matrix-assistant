import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import SyncIcon from '@mui/icons-material/Sync';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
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
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ApiError, getProgress, importMatrix, syncSkillMatrix, type MatrixImportResult } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { useKeycloakAuth } from '../hooks/useKeycloakAuth';
import { formatDate } from '../utils/format';

const MAX_MATRIX_UPLOAD_BYTES = 5 * 1024 * 1024;

const statGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
  gap: 1.5,
} as const;

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {label}
      </Typography>
      <Typography sx={{ fontWeight: 700, fontSize: '1.05rem', overflowWrap: 'anywhere' }}>
        {value}
      </Typography>
    </Paper>
  );
}

/** Экран прогресса: только официальные данные матрицы компетенций. */
export function ProgressPage() {
  const resource = useAsyncResource((signal) => getProgress(signal), []);
  const auth = useKeycloakAuth();
  const uploadAbortRef = useRef<AbortController | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [matrixUploading, setMatrixUploading] = useState(false);
  const [matrixResult, setMatrixResult] = useState<MatrixImportResult | null>(null);
  const [matrixError, setMatrixError] = useState<string | null>(null);

  useEffect(
    () => () => {
      uploadAbortRef.current?.abort();
    },
    [],
  );

  async function handleMatrixFileChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file || matrixUploading) return;

    setMatrixResult(null);
    setMatrixError(null);
    if (!/\.(xlsx|xlsm)$/i.test(file.name)) {
      setMatrixError('Выберите файл Excel с расширением .xlsx или .xlsm.');
      return;
    }
    if (file.size > MAX_MATRIX_UPLOAD_BYTES) {
      setMatrixError('Файл больше 5 МиБ. Загрузите матрицу меньшего размера.');
      return;
    }

    const controller = new AbortController();
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = controller;
    setMatrixUploading(true);
    try {
      const result = await importMatrix(file, controller.signal);
      if (controller.signal.aborted) return;
      setMatrixResult(result);
      resource.reload();
    } catch (error) {
      if (controller.signal.aborted) return;
      setMatrixError(
        error instanceof Error ? error.message : 'Не удалось загрузить матрицу компетенций.',
      );
    } finally {
      if (uploadAbortRef.current === controller) uploadAbortRef.current = null;
      if (!controller.signal.aborted) setMatrixUploading(false);
    }
  }

  async function handleSync(): Promise<void> {
    if (syncing) return;
    setSyncNotice(null);
    setSyncError(null);
    setSyncing(true);
    try {
      const token = await auth.getToken();
      const result = await syncSkillMatrix(token);
      setSyncNotice(
        `Синхронизировано: изучение ${result.studyingCount}, подтверждено ${result.confirmedCount}, цель ${result.targetLevel}.`,
      );
      resource.reload();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        auth.login();
        return;
      }
      setSyncError(
        error instanceof Error ? error.message : 'Не удалось синхронизировать данные с матрицей.',
      );
    } finally {
      setSyncing(false);
    }
  }

  if (resource.status === 'loading') return <LoadingState label="Загружаем прогресс…" />;
  if (resource.status === 'error') {
    return <ErrorState message={resource.error.message} onRetry={resource.reload} />;
  }

  const progress = resource.data;
  const official = progress.official;
  if (!official && progress.studying.length === 0 && progress.confirmed.length === 0) {
    return (
      <EmptyState
        title="Пока нет официальных данных о прогрессе"
        text="Войдите через Keycloak и нажмите «Обновить из матрицы», чтобы получить официальный план и компетенции."
        action={
          <Button variant="outlined" startIcon={<LoginIcon />} onClick={auth.login}>
            Войти через Keycloak
          </Button>
        }
      />
    );
  }

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'flex-start' } }}
      >
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
            Цель: {official?.plannedLevel || progress.targetLevel}
          </Typography>
          <Typography variant="h1">Прогресс к цели</Typography>
        </Box>

        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          {auth.status === 'authenticated' ? (
            <>
              <Button
                variant="outlined"
                startIcon={<SyncIcon />}
                onClick={() => void handleSync()}
                disabled={syncing}
              >
                {syncing ? 'Синхронизируем…' : 'Обновить из матрицы'}
              </Button>
              <Button variant="text" startIcon={<LogoutIcon />} onClick={auth.logout}>
                Выйти{auth.username ? ` (${auth.username})` : ''}
              </Button>
            </>
          ) : auth.status === 'loading' ? (
            <Button variant="outlined" disabled>
              Проверяем вход…
            </Button>
          ) : (
            <Button variant="outlined" startIcon={<LoginIcon />} onClick={auth.login}>
              Войти через Keycloak
            </Button>
          )}
          <Button
            variant="outlined"
            component="label"
            startIcon={<UploadFileIcon />}
            disabled={matrixUploading}
          >
            {matrixUploading ? 'Загружаем матрицу…' : 'Загрузить матрицу (.xlsx)'}
            <input
              hidden
              type="file"
              accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              aria-label="Файл Excel с матрицей компетенций"
              onChange={(event) => void handleMatrixFileChange(event)}
            />
          </Button>
          <Button variant="contained" endIcon={<ArrowForwardIcon />} href="#/tasks">
            Открыть задачи
          </Button>
        </Stack>
      </Stack>

      {auth.error && <Alert severity="warning">Не удалось подключиться к Keycloak: {auth.error}</Alert>}
      {syncNotice && <Alert severity="success">{syncNotice}</Alert>}
      {syncError && <Alert severity="error">{syncError}</Alert>}
      {matrixResult && (
        <Alert severity={matrixResult.warnings.length > 0 ? 'warning' : 'success'}>
          Матрица обновлена: {matrixResult.fileName}, лист «{matrixResult.sheetName}», версия{' '}
          {matrixResult.version}. Компетенций: {matrixResult.counts.total} (актуальных:{' '}
          {matrixResult.counts.actual}).
          {matrixResult.warnings.length > 0 && (
            <Typography variant="body2" sx={{ mt: 0.5 }}>
              {matrixResult.warnings.join('; ')}
            </Typography>
          )}
        </Alert>
      )}
      {matrixError && <Alert severity="error">{matrixError}</Alert>}

      {official && (
        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <Typography variant="h2">Официальный план матрицы</Typography>
              <Typography variant="body2" color="text.secondary">
                обновлён {formatDate(official.fetchedAt)}
              </Typography>
            </Stack>
            <Box sx={statGridSx}>
              <StatBox label="Текущий уровень" value={official.currentLevel ?? 'Не определён'} />
              <StatBox label="Плановый уровень" value={official.plannedLevel || '—'} />
              <StatBox
                label="Баллы: осн. / доп. / лид."
                value={`${official.currentScoresMain} / ${official.currentScoresAdditional} / ${official.currentScoresLeadership}`}
              />
              <StatBox
                label="Осталось до плана"
                value={`${official.remainsMain} осн. / ${official.remainsAdditional} доп.`}
              />
            </Box>
          </Stack>
        </Paper>
      )}

      {official && (
        <Box component="section" aria-label="Пробелы официального плана">
          <Stack spacing={1.5}>
            <Typography variant="h2">Пробелы</Typography>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1.5}>
                <Typography variant="body2">
                  Не хватает компетенций: <strong>{official.missingCompetences}</strong>
                </Typography>
                {official.missingClusters.length === 0 ? (
                  <Typography color="text.secondary">Пробелов по кластерам нет.</Typography>
                ) : (
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {official.missingClusters.map((cluster) => (
                      <Chip key={cluster} size="small" label={cluster} />
                    ))}
                  </Stack>
                )}
              </Stack>
            </Paper>
          </Stack>
        </Box>
      )}

      <Box component="section" aria-label="Компетенции на изучении">
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Typography variant="h2">Компетенции на изучении</Typography>
            <Typography variant="body2" color="text.secondary">
              Всего: {progress.studying.length}
            </Typography>
          </Stack>
          {progress.studying.length === 0 ? (
            <Typography color="text.secondary">
              Компетенций на изучении нет. Добавь их в матрице и нажми «Обновить из матрицы».
            </Typography>
          ) : (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                gap: 1.5,
              }}
            >
              {progress.studying.map((item) => (
                <Card key={item.competenceId} variant="outlined">
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Typography variant="h3">
                      {item.competenceId} · {item.name}
                    </Typography>
                    {item.knowledge && (
                      <Box>
                        <Chip size="small" label={item.knowledge} color="warning" variant="outlined" />
                      </Box>
                    )}
                    <Typography variant="body2" color="text.secondary">
                      {item.category} · {item.cluster}
                      {item.date ? ` · добавлена ${formatDate(item.date)}` : ''}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </Stack>
      </Box>

      <Accordion variant="outlined" disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>
            Защищённые компетенции ({progress.confirmed.length})
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          {progress.confirmed.length === 0 ? (
            <Typography color="text.secondary">Подтверждённых компетенций нет.</Typography>
          ) : (
            <List dense disablePadding>
              {progress.confirmed.map((item) => (
                <ListItem key={item.competenceId} disableGutters>
                  <ListItemText
                    primary={`${item.competenceId} · ${item.name}`}
                    secondary={`${item.category} · ${item.cluster}${item.knowledge ? ` · ${item.knowledge}` : ''}${
                      item.date ? ` · подтверждена ${formatDate(item.date)}` : ''
                    }`}
                  />
                </ListItem>
              ))}
            </List>
          )}
        </AccordionDetails>
      </Accordion>
    </Stack>
  );
}
