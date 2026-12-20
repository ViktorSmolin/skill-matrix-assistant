import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, Card, CardActionArea, CardContent, Chip, Paper, Stack, Typography } from '@mui/material';
import { getProgress } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { competenceHash } from '../routing';
import { formatDate } from '../utils/format';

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
export function ProgressPage({ refreshKey }: { refreshKey: number }) {
  const resource = useAsyncResource((signal) => getProgress(signal), [refreshKey]);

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
        text="Войдите через Keycloak в шапке и нажмите «Обновить из матрицы», чтобы получить официальный план и компетенции."
      />
    );
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
          Цель: {official?.plannedLevel || progress.targetLevel}
        </Typography>
        <Typography variant="h1">Прогресс к цели</Typography>
      </Box>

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
              {progress.studying.map((item) => {
                const content = (
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                    >
                      <Typography variant="h3" sx={{ overflowWrap: 'anywhere' }}>
                        {item.competenceId} · {item.name}
                      </Typography>
                      <ChevronRightIcon color="action" aria-hidden="true" />
                    </Stack>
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
                );
                const canOpen = Number.isSafeInteger(item.competenceId) && item.competenceId > 0;
                return (
                  <Card key={item.competenceId} variant="outlined" sx={{ height: '100%' }}>
                    {canOpen ? (
                      <CardActionArea
                        component="a"
                        href={competenceHash(item.competenceId)}
                        aria-label={`Открыть компетенцию ${item.competenceId}: ${item.name}`}
                        sx={{ height: '100%', alignItems: 'stretch' }}
                      >
                        {content}
                      </CardActionArea>
                    ) : (
                      content
                    )}
                  </Card>
                );
              })}
            </Box>
          )}
        </Stack>
      </Box>
    </Stack>
  );
}
