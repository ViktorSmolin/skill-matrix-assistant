import { Alert, Typography } from '@mui/material';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ApiError,
  importMatrix,
  syncSkillMatrix,
  type MatrixImportResult,
} from './api';
import { Layout } from './components/Layout';
import { useHashRoute } from './hooks/useHashRoute';
import { useKeycloakAuth } from './hooks/useKeycloakAuth';
import { CompetenceDetailPage } from './pages/CompetenceDetailPage';
import { ConfirmedPage } from './pages/ConfirmedPage';
import { EvidencePackPage } from './pages/EvidencePackPage';
import { MatrixPage } from './pages/MatrixPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProgressPage } from './pages/ProgressPage';
import { TaskDetailPage } from './pages/TaskDetailPage';
import { TasksPage } from './pages/TasksPage';
import type { ThemeMode } from './theme';

const MAX_MATRIX_UPLOAD_BYTES = 5 * 1024 * 1024;

interface AppProps {
  mode: ThemeMode;
  onToggleMode: () => void;
}

/** Корневой компонент: выбирает экран по hash-маршруту и хранит общее состояние входа и матрицы. */
export function App({ mode, onToggleMode }: AppProps) {
  const route = useHashRoute();
  const auth = useKeycloakAuth();
  const uploadAbortRef = useRef<AbortController | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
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

  function reloadData(): void {
    setRefreshKey((value) => value + 1);
  }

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
      reloadData();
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
      reloadData();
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

  let content;
  switch (route.name) {
    case 'progress':
      content = <ProgressPage refreshKey={refreshKey} />;
      break;
    case 'matrix':
      content = <MatrixPage refreshKey={refreshKey} />;
      break;
    case 'confirmed':
      content = <ConfirmedPage refreshKey={refreshKey} />;
      break;
    case 'competence':
      content = (
        <CompetenceDetailPage
          key={route.competenceId}
          competenceId={route.competenceId}
          refreshKey={refreshKey}
        />
      );
      break;
    case 'tasks':
      content = <TasksPage />;
      break;
    case 'task':
      content = <TaskDetailPage key={route.taskId} taskId={route.taskId} />;
      break;
    case 'evidence':
      content = (
        <EvidencePackPage
          key={`${route.taskId}-${route.competenceId}`}
          taskId={route.taskId}
          competenceId={route.competenceId}
        />
      );
      break;
    default:
      content = <NotFoundPage />;
  }

  const notices = (
    <>
      {auth.error && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Не удалось подключиться к Keycloak: {auth.error}
        </Alert>
      )}
      {syncNotice && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {syncNotice}
        </Alert>
      )}
      {syncError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {syncError}
        </Alert>
      )}
      {matrixResult && (
        <Alert
          severity={matrixResult.warnings.length > 0 ? 'warning' : 'success'}
          sx={{ mb: 2 }}
        >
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
      {matrixError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {matrixError}
        </Alert>
      )}
    </>
  );

  return (
    <Layout
      route={route}
      mode={mode}
      onToggleMode={onToggleMode}
      auth={auth}
      syncing={syncing}
      onSync={() => void handleSync()}
      matrixUploading={matrixUploading}
      onMatrixFileChange={(event) => void handleMatrixFileChange(event)}
      notices={notices}
    >
      {content}
    </Layout>
  );
}
