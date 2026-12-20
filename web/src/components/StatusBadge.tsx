import type { MatchVerdict } from '../api';
import { formatVerdict } from '../utils/format';

/** Бейдж вердикта матчера с цветом по уровню готовности. */
export function VerdictBadge({ verdict }: { verdict: MatchVerdict }) {
  const tone =
    verdict === 'ready_for_review'
      ? 'success'
      : verdict === 'needs_evidence'
        ? 'warning'
        : 'neutral';
  return <span className={`badge badge-${tone}`}>{formatVerdict(verdict)}</span>;
}
