import {
  Alert,
  AlertTitle,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';

/** Индикатор загрузки с объявлением для скринридеров. */
export function LoadingState({ label }: { label: string }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 4,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
      }}
      role="status"
      aria-live="polite"
    >
      <CircularProgress size={30} />
      <Typography color="text.secondary">{label}</Typography>
    </Paper>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  children?: ReactNode;
}

/** Алерт ошибки с кнопкой повтора и дополнительными действиями. */
export function ErrorState({
  title = 'Не удалось загрузить данные',
  message,
  onRetry,
  children,
}: ErrorStateProps) {
  return (
    <Alert
      severity="error"
      action={
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {onRetry && (
            <Button color="inherit" size="small" variant="outlined" onClick={onRetry}>
              Повторить
            </Button>
          )}
          {children}
        </Stack>
      }
    >
      <AlertTitle>{title}</AlertTitle>
      {message}
    </Alert>
  );
}

interface EmptyStateProps {
  title: string;
  text: string;
  action?: ReactNode;
}

/** Пустое состояние экрана с заголовком, текстом и действием. */
export function EmptyState({ title, text, action }: EmptyStateProps) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 3,
        borderStyle: 'dashed',
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 1.5,
      }}
    >
      <Typography variant="h2">{title}</Typography>
      <Typography color="text.secondary">{text}</Typography>
      {action && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>{action}</Box>
      )}
    </Paper>
  );
}
