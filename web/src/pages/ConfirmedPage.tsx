import { Box, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { getProgress } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { formatDate } from '../utils/format';

/** Экран защищённых компетенций: только официальные подтверждённые данные. */
export function ConfirmedPage({ refreshKey }: { refreshKey: number }) {
  const resource = useAsyncResource((signal) => getProgress(signal), [refreshKey]);

  if (resource.status === 'loading') return <LoadingState label="Загружаем защищённые компетенции…" />;
  if (resource.status === 'error') {
    return <ErrorState message={resource.error.message} onRetry={resource.reload} />;
  }

  const confirmed = resource.data.confirmed;

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
          Официальные данные
        </Typography>
        <Typography variant="h1">Защищённые компетенции</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          Подтверждено в матрице: {confirmed.length}
        </Typography>
      </Box>

      {confirmed.length === 0 ? (
        <EmptyState
          title="Защищённых компетенций пока нет"
          text="Войдите через Keycloak и нажмите «Обновить из матрицы», чтобы получить официальный список подтверждённых компетенций."
        />
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
            gap: 1.5,
          }}
        >
          {confirmed.map((item) => (
            <Card key={item.competenceId} variant="outlined">
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="h3">
                  {item.competenceId} · {item.name}
                </Typography>
                {item.knowledge && (
                  <Box>
                    <Chip size="small" label={item.knowledge} color="success" variant="outlined" />
                  </Box>
                )}
                <Typography variant="body2" color="text.secondary">
                  {item.category} · {item.cluster}
                  {item.date ? ` · подтверждена ${formatDate(item.date)}` : ''}
                </Typography>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
    </Stack>
  );
}
