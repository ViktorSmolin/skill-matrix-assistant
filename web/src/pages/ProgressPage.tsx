import { useState } from 'react';
import { ApiError, getProgress, syncSkillMatrix } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { useKeycloakAuth } from '../hooks/useKeycloakAuth';
import { formatDate, formatPriority, progressPercent } from '../utils/format';

/** Экран прогресса: уровни, категории, пробелы, официальный план и синхронизация. */
export function ProgressPage() {
  const resource = useAsyncResource((signal) => getProgress(signal), []);
  const auth = useKeycloakAuth();
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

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
      resource.reload();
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

  const official = progress.official;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Цель: {progress.targetLevel}</p>
          <h1>Прогресс к цели</h1>
        </div>
        <div className="actions">
          {auth.status === 'authenticated' ? (
            <>
              <button
                type="button"
                className="btn secondary"
                onClick={() => void handleSync()}
                disabled={syncing}
              >
                {syncing ? 'Синхронизируем…' : 'Обновить из матрицы'}
              </button>
              <button type="button" className="btn ghost" onClick={auth.logout}>
                Выйти{auth.username ? ` (${auth.username})` : ''}
              </button>
            </>
          ) : auth.status === 'loading' ? (
            <button type="button" className="btn secondary" disabled>
              Проверяем вход…
            </button>
          ) : (
            <button type="button" className="btn secondary" onClick={auth.login}>
              Войти через Keycloak
            </button>
          )}
          <a className="btn primary" href="#/tasks">
            Открыть задачи
          </a>
        </div>
      </header>

      {auth.error && (
        <div className="alert alert-warning" role="status">
          Не удалось подключиться к Keycloak: {auth.error}
        </div>
      )}
      {syncNotice && (
        <div className="alert alert-success" role="status">
          {syncNotice}
        </div>
      )}
      {syncError && (
        <div className="alert alert-error" role="alert">
          {syncError}
        </div>
      )}

      {official && (
        <section className="section panel" aria-label="Официальный план матрицы">
          <div className="section-header">
            <h2>Официальный план матрицы</h2>
            <span className="muted">обновлён {formatDate(official.fetchedAt)}</span>
          </div>
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">Текущий уровень</span>
              <strong>{official.currentLevel ?? 'Не определён'}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Плановый уровень</span>
              <strong>{official.plannedLevel || '—'}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Баллы: осн. / доп. / лид.</span>
              <strong>
                {official.currentScoresMain} / {official.currentScoresAdditional} /{' '}
                {official.currentScoresLeadership}
              </strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Осталось до плана</span>
              <strong>
                {official.remainsMain} осн. / {official.remainsAdditional} доп.
              </strong>
            </div>
          </div>
          <p className="muted">
            Не хватает компетенций: {official.missingCompetences}
            {official.missingClusters.length > 0
              ? ` · кластеры: ${official.missingClusters.join(', ')}`
              : ''}
          </p>
        </section>
      )}

      <section className="section" aria-label="Компетенции на изучении">
        <div className="section-header">
          <h2>Компетенции на изучении</h2>
          <span className="muted">Всего: {progress.studying.length}</span>
        </div>
        {progress.studying.length === 0 ? (
          <p className="muted">
            Компетенций на изучении нет. Добавь их в матрице и нажми «Обновить из матрицы».
          </p>
        ) : (
          <div className="card-grid">
            {progress.studying.map((item) => (
              <article key={item.competenceId} className="card">
                <header className="card-header">
                  <h3>
                    {item.competenceId} · {item.name}
                  </h3>
                </header>
                {item.knowledge && (
                  <div className="badge-row">
                    <span className="badge badge-warning">{item.knowledge}</span>
                  </div>
                )}
                <p className="muted">
                  {item.category} · {item.cluster}
                  {item.date ? ` · добавлена ${formatDate(item.date)}` : ''}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <details className="details">
        <summary>Защищённые компетенции ({progress.confirmed.length})</summary>
        {progress.confirmed.length === 0 ? (
          <p className="muted">Подтверждённых компетенций нет.</p>
        ) : (
          <ul className="compact-list">
            {progress.confirmed.map((item) => (
              <li key={item.competenceId}>
                <strong>
                  {item.competenceId} · {item.name}
                </strong>
                <span className="muted">
                  {' '}
                  · {item.category} · {item.cluster}
                  {item.knowledge ? ` · ${item.knowledge}` : ''}
                  {item.date ? ` · подтверждена ${formatDate(item.date)}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </details>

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
