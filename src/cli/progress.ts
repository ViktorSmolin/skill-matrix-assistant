import type { ProgressSnapshot } from '../core/profile/index.js';

export function formatProgressText(snapshot: ProgressSnapshot): string {
  const lines: string[] = [];
  lines.push(`Утверждён: ${snapshot.approvedLevel ?? '—'}`);
  lines.push(`Заработан: ${snapshot.earnedLevel}`);
  lines.push(`Следующий: ${snapshot.nextLevel ?? '—'}`);
  lines.push(`Цель: ${snapshot.targetLevel}`);
  lines.push('');
  lines.push(`Категории (цель ${snapshot.targetLevel}):`);
  for (const category of snapshot.categories) {
    const score = category.affectsLevel ? '' : ' (не влияет на уровень)';
    lines.push(
      `- ${category.name}: ${category.score} / ${category.targetThreshold} (осталось ${category.missing})${score}`,
    );
  }
  lines.push('');
  lines.push(`Осталось до ${snapshot.targetLevel}: ${snapshot.missing.total}`);
  lines.push(
    `  на изучении: ${snapshot.missing.byStatus.studying}, не начато: ${snapshot.missing.byStatus.not_started}`,
  );
  lines.push('');
  lines.push('Следующие действия:');
  snapshot.nextActions.forEach((action, index) => {
    const status = action.status === 'studying' ? 'на изучении' : 'не начато';
    lines.push(
      `${index + 1}. [${action.priority}] ${action.competenceId} — ${action.name} (${status}, ${action.points} балл.)`,
    );
  });
  if (snapshot.alerts.length > 0) {
    lines.push('');
    lines.push('Предупреждения:');
    for (const alert of snapshot.alerts) lines.push(`- ${alert}`);
  }
  return lines.join('\n');
}
