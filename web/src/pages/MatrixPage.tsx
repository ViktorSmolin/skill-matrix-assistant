import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SearchIcon from '@mui/icons-material/Search';
import {
  Box,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  FormControl,
  InputAdornment,
  InputLabel,
  NativeSelect,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import { getMatrixCompetences, type MatrixCompetenceItem } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { competenceHash } from '../routing';

const CATEGORY_ORDER = ['Основные', 'Дополнительные', 'Эффективность', 'Лидерство'];

function groupByCategory(items: MatrixCompetenceItem[]): Array<[string, MatrixCompetenceItem[]]> {
  const groups = new Map<string, MatrixCompetenceItem[]>();
  for (const item of items) {
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category)!.push(item);
  }
  return [...groups.entries()].sort(([a], [b]) => {
    const indexA = CATEGORY_ORDER.indexOf(a);
    const indexB = CATEGORY_ORDER.indexOf(b);
    if (indexA !== -1 || indexB !== -1) {
      return (indexA === -1 ? Number.MAX_SAFE_INTEGER : indexA) - (indexB === -1 ? Number.MAX_SAFE_INTEGER : indexB);
    }
    return a.localeCompare(b, 'ru');
  });
}

/** Полный список компетенций из матрицы с поиском и переходом в карточку. */
export function MatrixPage({ refreshKey = 0 }: { refreshKey?: number }) {
  const resource = useAsyncResource((signal) => getMatrixCompetences(signal), [refreshKey]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [cluster, setCluster] = useState('all');

  const items = resource.status === 'success' ? resource.data.items : [];
  const categories = useMemo(
    () => [...new Set(items.map((item) => item.category))].sort((a, b) => a.localeCompare(b, 'ru')),
    [items],
  );
  const clusters = useMemo(
    () => [...new Set(items.map((item) => item.cluster))].sort((a, b) => a.localeCompare(b, 'ru')),
    [items],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (cluster !== 'all' && item.cluster !== cluster) return false;
      if (!needle) return true;
      return [item.name, String(item.id), item.category, item.cluster]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [items, query, category, cluster]);

  const grouped = useMemo(() => groupByCategory(filtered), [filtered]);

  if (resource.status === 'loading') return <LoadingState label="Загружаем матрицу компетенций…" />;
  if (resource.status === 'error') {
    return <ErrorState message={resource.error.message} onRetry={resource.reload} />;
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
          Матрица компетенций
        </Typography>
        <Typography variant="h1">Все компетенции</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          В матрице: {resource.data.total} · версия {resource.data.version} · показано: {filtered.length}
        </Typography>
      </Box>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ alignItems: { md: 'center' } }}>
        <TextField
          size="small"
          label="Поиск"
          placeholder="Название, id или кластер"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          sx={{ minWidth: { md: 320 } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel htmlFor="matrix-category">Категория</InputLabel>
          <NativeSelect
            id="matrix-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">Все категории</option>
            {categories.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </NativeSelect>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 220 }}>
          <InputLabel htmlFor="matrix-cluster">Кластер</InputLabel>
          <NativeSelect id="matrix-cluster" value={cluster} onChange={(event) => setCluster(event.target.value)}>
            <option value="all">Все кластеры</option>
            {clusters.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </NativeSelect>
        </FormControl>
      </Stack>

      {grouped.length === 0 ? (
        <EmptyState
          title="Компетенции не найдены"
          text="Измените запрос или сбросьте фильтры категории и кластера."
        />
      ) : (
        grouped.map(([categoryName, categoryItems]) => (
          <Box component="section" key={categoryName} aria-label={`Категория ${categoryName}`}>
            <Stack spacing={1.5}>
              <Typography variant="h2">
                {categoryName}{' '}
                <Typography component="span" variant="body2" color="text.secondary">
                  ({categoryItems.length})
                </Typography>
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                  gap: 1.25,
                }}
              >
                {categoryItems.map((item) => (
                  <Card key={item.id} variant="outlined" sx={{ height: '100%' }}>
                    <CardActionArea
                      component="a"
                      href={competenceHash(item.id)}
                      aria-label={`Открыть компетенцию ${item.id}: ${item.name}`}
                      sx={{ height: '100%', alignItems: 'stretch' }}
                    >
                      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                        >
                          <Typography variant="h3" sx={{ overflowWrap: 'anywhere' }}>
                            {item.id} · {item.name}
                          </Typography>
                          <ChevronRightIcon color="action" aria-hidden="true" />
                        </Stack>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                          <Chip size="small" label={item.category} variant="outlined" />
                          <Chip size="small" label={item.cluster} variant="outlined" />
                        </Stack>
                      </CardContent>
                    </CardActionArea>
                  </Card>
                ))}
              </Box>
            </Stack>
          </Box>
        ))
      )}
    </Stack>
  );
}
