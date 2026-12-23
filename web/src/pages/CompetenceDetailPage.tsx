import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert,
  AlertTitle,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  Divider,
  IconButton,
  LinearProgress,
  Link,
  Paper,
  Popover,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ApiError,
  getCompetenceDetail,
  getHumanDescription,
  searchCompetenceMaterials,
  type CompetenceDetail,
  type CompetenceMaterial,
} from '../api';
import { ErrorState, LoadingState } from '../components/AsyncState';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { safeHttpUrl } from '../utils/format';

const detailGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 3fr) minmax(0, 2fr)' },
  gap: 2,
  alignItems: 'start',
} as const;

const textValueSx = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } as const;

function BackToProgressButton() {
  return (
    <Button variant="outlined" startIcon={<ArrowBackIcon />} href="#/progress">
      К прогрессу
    </Button>
  );
}

function DetailSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.25}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <Typography variant="h2">{title}</Typography>
          {action}
        </Stack>
        {children}
      </Stack>
    </Paper>
  );
}

function DescriptionHint({ detail }: { detail: CompetenceDetail }) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [humanDescription, setHumanDescription] = useState<string | null>(null);
  const [cached, setCached] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rawDescription = detail.description?.trim() ?? '';
  const requirements = detail.requirements;

  useEffect(
    () => () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  function clearCloseTimer(): void {
    if (!closeTimerRef.current) return;
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
  }

  function close(): void {
    clearCloseTimer();
    setOpen(false);
    setAnchorEl(null);
    setPinned(false);
  }

  async function load(force = false): Promise<void> {
    if (!rawDescription) return;
    if (loading || abortRef.current) return;
    if (!force && (humanDescription !== null || error !== null)) return;
    setLoading(true);
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await getHumanDescription(detail.id, controller.signal);
      if (controller.signal.aborted) return;
      setHumanDescription(result.humanDescription);
      setCached(result.cached);
    } catch (descriptionError) {
      if (controller.signal.aborted) return;
      setHumanDescription(null);
      setError(
        descriptionError instanceof Error
          ? descriptionError.message
          : 'Не удалось переработать описание.',
      );
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function handleShow(anchor: HTMLElement, pin = false): void {
    clearCloseTimer();
    if (pin) setPinned(true);
    setAnchorEl(anchor);
    setOpen(true);
    void load();
  }

  function handleMouseLeave(): void {
    if (pinned) return;
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setOpen(false);
      setAnchorEl(null);
    }, 180);
  }

  const showFallback = Boolean(error) || !rawDescription;
  const shownDescription = humanDescription ?? rawDescription;

  return (
    <>
      <IconButton
        size="small"
        color="warning"
        aria-label="Описание простыми словами"
        aria-haspopup="dialog"
        aria-expanded={open}
        onMouseEnter={(event) => handleShow(event.currentTarget)}
        onMouseLeave={handleMouseLeave}
        onFocus={(event) => handleShow(event.currentTarget)}
        onClick={(event) => handleShow(event.currentTarget, true)}
      >
        <ErrorOutlineIcon fontSize="small" />
      </IconButton>
      <Popover
        open={open && Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={(_event, reason) => {
          const anchor = anchorEl;
          if (reason === 'escapeKeyDown') anchor?.focus();
          close();
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            onMouseEnter: clearCloseTimer,
            onMouseLeave: handleMouseLeave,
            sx: { p: 2, maxWidth: 420, maxHeight: '70vh', overflowY: 'auto' },
          },
        }}
      >
        <Stack spacing={1.25} aria-live="polite">
          <Typography variant="h3">Описание простыми словами</Typography>

          {!rawDescription ? (
            <Typography variant="body2" color="text.secondary">
              Описание пока не заполнено.
            </Typography>
          ) : loading ? (
            <>
              <Typography variant="body2" color="text.secondary">
                DeepSeek Harness перерабатывает описание...
              </Typography>
              <Typography variant="body2" sx={textValueSx}>
                {rawDescription}
              </Typography>
            </>
          ) : showFallback ? (
            <>
              <Alert severity="warning" sx={{ py: 0.5 }}>
                Не удалось переработать описание. Показан исходный текст.
              </Alert>
              <Typography variant="body2" sx={textValueSx}>
                {rawDescription}
              </Typography>
              <Box>
                <Button variant="outlined" size="small" onClick={() => void load(true)}>
                  Повторить
                </Button>
              </Box>
            </>
          ) : (
            <>
              <Typography variant="body2" sx={textValueSx}>
                {shownDescription}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {cached ? 'Переработано DeepSeek Harness · из кэша' : 'Переработано DeepSeek Harness'}
              </Typography>
            </>
          )}

          <Divider />

          <Typography variant="h3">Что требуется</Typography>
          {!requirements ? (
            <Typography variant="body2" color="text.secondary">
              Для этой компетенции требования к защите пока не заполнены. Ориентируйтесь на
              описание, контрольно-оценочные средства и индикатор.
            </Typography>
          ) : (
            <>
              <Typography variant="body2">
                Чтобы подтвердить компетенцию, нужно выполнить требование на рабочей задаче:
              </Typography>
              <Typography variant="body2" sx={{ ...textValueSx, fontWeight: 600 }}>
                {requirements.threshold || '—'}
              </Typography>
              {requirements.evidencePackage.length > 0 && (
                <>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Для защиты приложите:
                  </Typography>
                  <BulletList items={requirements.evidencePackage} />
                </>
              )}
              {requirements.taskChecklist.length > 0 && (
                <>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Перед сдачей проверьте:
                  </Typography>
                  <BulletList items={requirements.taskChecklist} />
                </>
              )}
            </>
          )}
        </Stack>
      </Popover>
    </>
  );
}

function TextOrFallback({ value, fallback = '—' }: { value: string | null; fallback?: string }) {
  const text = value?.trim();
  return (
    <Typography variant="body2" color={text ? 'text.primary' : 'text.secondary'} sx={textValueSx}>
      {text || fallback}
    </Typography>
  );
}

function BulletList({ items }: { items: string[] }) {
  if (items.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        —
      </Typography>
    );
  }
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      {items.map((item, index) => (
        <Typography component="li" variant="body2" key={`${index}-${item}`} sx={textValueSx}>
          {item}
        </Typography>
      ))}
    </Box>
  );
}

function AgentMaterialCard({
  material,
  isPrimary,
}: {
  material: CompetenceMaterial;
  isPrimary: boolean;
}) {
  const safeUrl = safeHttpUrl(material.url);
  return (
    <Card variant="outlined">
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Typography variant="h3" sx={{ overflowWrap: 'anywhere' }}>
          {material.title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {material.source}
        </Typography>
        {material.snippet && (
          <Typography variant="body2" sx={textValueSx}>
            {material.snippet}
          </Typography>
        )}
        {material.reason && (
          <Typography variant="body2" color="text.secondary" sx={textValueSx}>
            Почему подходит: {material.reason}
          </Typography>
        )}
        {safeUrl ? (
          <Box>
            <Button
              variant={isPrimary ? 'contained' : 'outlined'}
              size="small"
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              endIcon={<OpenInNewIcon />}
            >
              {isPrimary ? 'Открыть материал' : 'Открыть'}
            </Button>
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {material.url} (ссылка недоступна)
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

function MaterialsColumn({
  competenceId,
  studyPlan,
}: {
  competenceId: number;
  studyPlan: CompetenceDetail['studyPlan'];
}) {
  const [materials, setMaterials] = useState<CompetenceMaterial[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  async function handleSearch(): Promise<void> {
    if (loading) return;
    setLoading(true);
    setError(null);
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    try {
      const result = await searchCompetenceMaterials(competenceId, controller.signal);
      if (controller.signal.aborted) return;
      setMaterials(result.materials);
      setSearched(true);
    } catch (searchError) {
      if (controller.signal.aborted) return;
      setError(
        searchError instanceof Error ? searchError.message : 'Не удалось найти материалы.',
      );
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  const firstSafeIndex = materials.findIndex((material) => safeHttpUrl(material.url) !== null);
  const searchButton = (
    <Button
      variant={searched ? 'outlined' : 'contained'}
      size="small"
      startIcon={<SearchIcon />}
      onClick={() => void handleSearch()}
      disabled={loading}
    >
      {loading ? 'Ищем материалы…' : searched ? 'Найти ещё раз' : 'Найти материалы'}
    </Button>
  );

  return (
    <DetailSection title="Материалы для изучения" action={searchButton}>
      <Typography variant="body2" color="text.secondary">
        Поиск выполняет DeepSeek Harness в интернете.
      </Typography>

      {loading && (
        <Box>
          <LinearProgress aria-label="Поиск материалов" />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            DeepSeek Harness ищет материалы…
          </Typography>
        </Box>
      )}

      {!loading && error && <Alert severity="error">{error}</Alert>}

      {!loading && !error && materials.length > 0 && (
        <Stack spacing={1.25}>
          {materials.map((material, index) => (
            <AgentMaterialCard
              key={`${material.title}-${material.url}`}
              material={material}
              isPrimary={index === firstSafeIndex}
            />
          ))}
        </Stack>
      )}

      {!loading && !error && searched && materials.length === 0 && (
        <Typography color="text.secondary">
          DeepSeek Harness не нашла подходящих материалов. Попробуйте повторить поиск.
        </Typography>
      )}

      {!loading && !error && !searched && materials.length === 0 && (
        <Typography color="text.secondary">
          Материалы для изучения пока не найдены. Нажмите «Найти материалы».
        </Typography>
      )}

      {studyPlan && (
        <>
          <Box sx={{ pt: 0.5 }}>
            <Typography variant="subtitle2" component="div" sx={{ fontWeight: 700, mb: 0.5 }}>
              Практика
            </Typography>
            <Typography variant="body2" sx={textValueSx}>
              {studyPlan.practice.action}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ ...textValueSx, mt: 0.5 }}>
              Ожидаемый артефакт: {studyPlan.practice.expectedArtifact}
            </Typography>
          </Box>

          <Box>
            <Typography variant="subtitle2" component="div" sx={{ fontWeight: 700, mb: 0.5 }}>
              Самопроверка
            </Typography>
            <BulletList items={studyPlan.selfCheck} />
          </Box>
        </>
      )}
    </DetailSection>
  );
}

/** Экран компетенции: официальные поля матрицы/критериев и материалы для изучения. */
export function CompetenceDetailPage({
  competenceId,
  refreshKey = 0,
}: {
  competenceId: number;
  refreshKey?: number;
}) {
  const resource = useAsyncResource(
    (signal) => getCompetenceDetail(competenceId, signal),
    [competenceId, refreshKey],
  );

  if (resource.status === 'loading') return <LoadingState label="Загружаем компетенцию…" />;
  if (resource.status === 'error') {
    if (resource.error instanceof ApiError && resource.error.status === 404) {
      return (
        <Alert
          severity="error"
          action={<BackToProgressButton />}
          sx={{ alignItems: 'flex-start' }}
        >
          <AlertTitle>Компетенция не найдена</AlertTitle>
          {resource.error.message}
        </Alert>
      );
    }
    return (
      <ErrorState
        title="Не удалось загрузить компетенцию"
        message={resource.error.message}
        onRetry={resource.reload}
      >
        <BackToProgressButton />
      </ErrorState>
    );
  }

  const detail = resource.data;
  const requirements = detail.requirements;

  return (
    <Stack spacing={3}>
      <Stack spacing={1}>
        <Breadcrumbs aria-label="Хлебные крошки">
          <Link href="#/progress" color="inherit" underline="hover">
            Прогресс
          </Link>
          <Typography color="text.primary">{detail.id}</Typography>
        </Breadcrumbs>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
        >
          <Box>
            <Typography variant="h1">
              {detail.id} · {detail.name}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              {detail.category} · {detail.cluster}
            </Typography>
          </Box>
          <BackToProgressButton />
        </Stack>
      </Stack>

      <Box sx={detailGridSx}>
        <Stack spacing={2}>
          <DetailSection title="Требования для защиты">
            {!requirements ? (
              <Typography color="text.secondary">Требования к защите пока не заполнены</Typography>
            ) : (
              <>
                <Box>
                  <Typography variant="subtitle2" component="div" sx={{ fontWeight: 700, mb: 0.5 }}>
                    Порог
                  </Typography>
                  <TextOrFallback value={requirements.threshold} />
                </Box>
                <Box>
                  <Typography variant="subtitle2" component="div" sx={{ fontWeight: 700, mb: 0.5 }}>
                    Пакет доказательств
                  </Typography>
                  <BulletList items={requirements.evidencePackage} />
                </Box>
                <Box>
                  <Typography variant="subtitle2" component="div" sx={{ fontWeight: 700, mb: 0.5 }}>
                    Чек-лист задачи
                  </Typography>
                  <BulletList items={requirements.taskChecklist} />
                </Box>
              </>
            )}
          </DetailSection>

          <DetailSection title="Описание" action={<DescriptionHint detail={detail} />}>
            <TextOrFallback value={detail.description} />
          </DetailSection>

          <DetailSection title="Контрольно-оценочные средства">
            <TextOrFallback value={detail.controlEvaluationTools} />
          </DetailSection>

          <DetailSection title="Полезные ресурсы">
            <TextOrFallback value={detail.usefulResources} />
          </DetailSection>

          <DetailSection title="Индикатор">
            <TextOrFallback value={detail.indicator} />
          </DetailSection>

          <DetailSection title="Кому можно сдать">
            <TextOrFallback value={detail.approver} fallback="Проверяющий не указан" />
          </DetailSection>
        </Stack>

        <MaterialsColumn competenceId={detail.id} studyPlan={detail.studyPlan} />
      </Box>
    </Stack>
  );
}
