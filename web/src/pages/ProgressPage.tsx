import { getProgress } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { formatPriority, progressPercent } from '../utils/format';

/** Экран прогресса: уровни, категории, пробелы и очередь действий. */
export function ProgressPage() {
  const resource = useAsyncResource((signal) => getProgress(signal), []);

  if (resource.status === 'loading') return <LoadingState label="Загружаем прогресс…" />;
  if (resource.status === 'error') {
    return <ErrorState message={resource.error.message} onRetry={resource.reload} />;
  }

  const progress = resource.data;
  if (progress.categories.length === 0 && progress.nextActions.length === 0) {
    return (
      <EmptyState
        title="Пока нет данных о прогрессе"
        text="Проверьте профиль и цель: категории и очередь действий появятся после загрузки данных."
        action={
          <button type="button" className="btn primary" onClick={resource.reload}>
            Повторить
          </button>
        }
      />
    );
  }

  const shownActions = progress.nextActions.slice(0, 10);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Цель: {progress.targetLevel}</p>
          <h1>Прогресс к цели</h1>
        </div>
        <a className="btn primary" href="#/tasks">
          Открыть задачи
        </a>
      </header>

      {progress.alerts.length > 0 && (
        <div className="stack" role="status">
          {progress.alerts.map((alert) => (
            <div key={alert} className="alert alert-warning">
              {alert}
            </div>
          ))}
        </div>
      )}

      <section aria-label="Уровни">
        <div className="stat-grid">
          <div className="stat-card">
            <span className="stat-label">Утверждён</span>
            <strong>{progress.approvedLevel ?? 'Не определён'}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Заработан</span>
            <strong>{progress.earnedLevel}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Следующий</span>
            <strong>{progress.nextLevel ?? '—'}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Цель</span>
            <strong>{progress.targetLevel}</strong>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Категории</h2>
        <div className="card-grid">
          {progress.categories.map((category) => {
            const percent = progressPercent(category.score, category.targetThreshold);
            return (
              <article key={category.id} className="card">
                <header className="card-header">
                  <h3>{category.name}</h3>
                  {!category.affectsLevel && <span className="badge">не влияет на уровень</span>}
                </header>
                <p className="metric">
                  <strong>{category.score}</strong> / {category.targetThreshold} баллов
                </p>
                <div
                  className="progress"
                  role="progressbar"
                  aria-label={`${category.name}: ${percent}%`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                >
                  <span style={{ width: `${percent}%` }} />
                </div>
                <p className="muted">
                  Не хватает компетенций: {category.missing}
                  {category.nextThreshold !== null
                    ? ` · порог следующего уровня: ${category.nextThreshold}`
                    : ''}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <div className="two-columns">
        <section className="section">
          <h2>Пробелы</h2>
          <p className="metric">
            Всего: <strong>{progress.missing.total}</strong> · изучается:{' '}
            {progress.missing.byStatus.studying} · не начато:{' '}
            {progress.missing.byStatus.not_started}
          </p>
          {progress.missing.byCluster.length === 0 ? (
            <p className="muted">Пробелов по кластерам нет.</p>
          ) : (
            <ul className="list">
              {progress.missing.byCluster.map((cluster) => (
                <li key={cluster.cluster}>
                  <span>{cluster.cluster}</span>
                  <span className="muted">
                    {cluster.total} всего · {cluster.studying} изучается · {cluster.notStarted} не
                    начато
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="section">
          <h2>Следующие действия</h2>
          {shownActions.length === 0 ? (
            <p className="muted">Очередь действий пуста.</p>
          ) : (
            <>
              <ol className="action-list">
                {shownActions.map((action) => (
                  <li key={action.competenceId}>
                    <div>
                      <strong>
                        {action.competenceId} · {action.name}
                      </strong>
                      <span className="muted">
                        {action.cluster} · {action.points} баллов ·{' '}
                        {action.status === 'studying' ? 'изучается' : 'не начато'}
                      </span>
                    </div>
                    <span className="badge">{formatPriority(action.priority)}</span>
                  </li>
                ))}
              </ol>
              {progress.nextActions.length > shownActions.length && (
                <p className="muted">
                  Показаны первые {shownActions.length} из {progress.nextActions.length}.
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
