import { Button, Paper, Stack, Typography } from '@mui/material';

/** Страница для неизвестного hash-маршрута. */
export function NotFoundPage() {
  return (
    <Paper
      variant="outlined"
      sx={{ p: 4, borderStyle: 'dashed', display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      <Typography variant="h1">Страница не найдена</Typography>
      <Typography color="text.secondary">
        Такого адреса нет. Вернитесь к прогрессу или задачам.
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button variant="contained" href="#/progress">
          К прогрессу
        </Button>
        <Button variant="outlined" href="#/tasks">
          К задачам
        </Button>
      </Stack>
    </Paper>
  );
}
