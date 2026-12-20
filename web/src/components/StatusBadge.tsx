import { Chip } from '@mui/material';
import type { MatchVerdict } from '../api';
import { formatVerdict } from '../utils/format';

/** Бейдж вердикта матчера с цветом по уровню готовности. */
export function VerdictBadge({ verdict }: { verdict: MatchVerdict }) {
  const color = verdict === 'ready_for_review' ? 'success' : verdict === 'needs_evidence' ? 'warning' : 'default';
  return (
    <Chip
      size="small"
      label={formatVerdict(verdict)}
      color={color}
      variant={verdict === 'not_match' ? 'outlined' : 'filled'}
    />
  );
}
