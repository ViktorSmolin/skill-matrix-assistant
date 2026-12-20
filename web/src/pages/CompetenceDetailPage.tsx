import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
  Alert,
  AlertTitle,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  Link,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import {
  ApiError,
  getCompetenceDetail,
  type CompetenceDetail,
  type StudyPlanResource,
} from '../api';
import { ErrorState, LoadingState } from '../components/AsyncState';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { formatDate, safeHttpUrl } from '../utils/format';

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

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.25}>
        <Typography variant="h2">{title}</Typography>
        {children}
      </Stack>
    </Paper>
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

function formatSourceType(sourceType: string): string {
  if (sourceType === 'official_docs') return 'Официальная документация';
  if (sourceType === 'internal_docs' || sourceType === 'internal_doc') return 'Внутренние материалы';
  return sourceType;
}

function StudyResourceCard({
  resource,
  isPrimary,
}: {
  resource: StudyPlanResource;
  isPrimary: boolean;
}) {
  const safeUrl = safeHttpUrl(resource.url);
  return (
    <Card variant="outlined">
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Typography variant="h3" sx={{ overflowWrap: 'anywhere' }}>
          {resource.title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {formatSourceType(resource.sourceType)} · актуально до {formatDate(resource.expiresAt)}
        </Typography>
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
            {resource.url} (ссылка недоступна)
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

function MaterialsColumn({ studyPlan }: { studyPlan: CompetenceDetail['studyPlan'] }) {
  if (!studyPlan) {
    return (
      <DetailSection title="Материалы для изучения">
        <Typography color="text.secondary">Материалы для изучения пока не добавлены</Typography>
      </DetailSection>
    );
  }

  const firstSafeIndex = studyPlan.resources.findIndex((resource) => safeHttpUrl(resource.url) !== null);

  return (
    <DetailSection title="Материалы для изучения">
      {studyPlan.resources.length === 0 ? (
        <Typography color="text.secondary">Материалы для изучения пока не добавлены</Typography>
      ) : (
        <Stack spacing={1.25}>
          {studyPlan.resources.map((resource, index) => (
            <StudyResourceCard
              key={`${resource.title}-${resource.url}`}
              resource={resource}
              isPrimary={index === firstSafeIndex}
            />
          ))}
        </Stack>
      )}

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

          <DetailSection title="Описание">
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

        <MaterialsColumn studyPlan={detail.studyPlan} />
      </Box>
    </Stack>
  );
}
