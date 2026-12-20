import { useState } from 'react';
import { deleteTask, getTask, getTaskMatches, type Artifact } from '../api';
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { VerdictBadge } from '../components/StatusBadge';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { evidenceHash, taskHash } from '../routing';
import { formatConfidence, formatDate, safeHttpUrl } from '../utils/format';

function ArtifactItem({ artifact }: { artifact: Artifact }) {
  const safeUrl = safeHttpUrl(artifact.url);
  const title = artifact.label || artifact.type;
  return (
    <li>
      <strong>{title}</strong> <span className="muted">({artifact.type})</span>
      {artifact.summary && <p className="muted">{artifact.summary}</p>}
      {artifact.url &&
        (safeUrl ? (
          <a href={safeUrl} target="_blank" rel="noopener noreferrer">
            {artifact.url}
          </a>
        ) : (
          <span className="muted">{artifact.url} (ссылка недоступна)</span>
        ))}
    </li>
  );
}

/** Экран задачи: метаданные, матчи и переход к пакету доказательств. */
export function TaskDetailPage({ taskId }: { taskId: string }) {
  const resource = useAsyncResource(async (signal) => {
    const [task, matches] = await Promise.all([
      getTask(taskId, signal),
      getTaskMatches(taskId, signal),
    ]);
    return { task, matches };
  }, [taskId]);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (resource.status === 'loading') return <LoadingState label="Загружаем задачу и матчи…" />;
  if (resource.status === 'error') {
    return (
      <ErrorState message={resource.error.message} onRetry={resource.reload}>
        <a className="btn secondary" href="#/tasks">
          ← К задачам
        </a>
      </ErrorState>
    );
  }

  const { task, matches } = resource.data;
  const safeTaskUrl = safeHttpUrl(task.url);

  async function handleDelete(): Promise<void> {
    if (deleting) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteTask(task.taskId);
      setConfirmDeleteOpen(false);
      window.location.hash = '#/tasks';
    } catch (error) {
      setConfirmDeleteOpen(false);
      setDeleteError(
        error instanceof Error ? error.message : 'Не удалось удалить задачу. Попробуйте ещё раз.',
      );
      setDeleting(false);
    }
  }

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="Хлебные крошки">
        <a href="#/tasks">Задачи</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{task.taskId}</span>
      </nav>

      <header className="page-header">
        <div>
          <p className="eyebrow">{task.taskId}</p>
          <h1>{task.title}</h1>
          <p className="muted">
            {task.project} · source: {task.source} · обновлена {formatDate(task.updatedAt)}
          </p>
        </div>
        <div className="actions">
          <a className="btn secondary" href="#/tasks">
            ← К задачам
          </a>
          <button
            type="button"
            className="btn danger"
            onClick={() => setConfirmDeleteOpen(true)}
            disabled={deleting}
          >
            Удалить задачу
          </button>
        </div>
      </header>

      {deleteError && (
        <p className="alert alert-error" role="alert">
          {deleteError}
        </p>
      )}

      <div className="badge-row">
        <span className="badge">{task.projectType}</span>
        {task.qualityFlags.hasAC ? (
          <span className="badge">Критерии приёмки ✓</span>
        ) : (
          <span className="badge badge-warning">Критерии приёмки не указаны</span>
        )}
        {task.qualityFlags.hasArtifacts ? (
          <span className="badge">Артефакты ✓</span>
        ) : (
          <span className="badge badge-warning">Артефакты не указаны</span>
        )}
        {task.qualityFlags.secretsDetected && (
          <span className="badge badge-warning">Секреты замаскированы</span>
        )}
      </div>

      {task.qualityFlags.secretsDetected && (
        <div className="alert alert-warning" role="status">
          В тексте задачи обнаружены и замаскированы секреты.
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Удалить задачу?"
        message={`Задача ${task.taskId} «${task.title}» будет удалена. Действие нельзя отменить.`}
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          if (!deleting) setConfirmDeleteOpen(false);
        }}
      />

      <section className="section" aria-labelledby="matches-heading">
        <div className="section-header">
          <h2 id="matches-heading">Подходящие компетенции</h2>
          <span className="muted">Найдено: {matches.length}</span>
        </div>

        {matches.length === 0 ? (
          <EmptyState
            title="Подходящих компетенций не найдено"
            text="Проверьте описание задачи и артефакты. Можно вернуться к списку задач."
            action={
              <a className="btn secondary" href="#/tasks">
                ← К задачам
              </a>
            }
          />
        ) : (
          <div className="match-list">
            {matches.map((match, index) => {
              const isPrimary = index === 0;
              return (
                <article key={match.competenceId} className="card match-card">
                  <header className="card-header">
                    <div>
                      <h3>
                        {match.competenceId} · {match.competenceName}
                      </h3>
                      <p className="muted">
                        Уверенность: {formatConfidence(match.confidence)} · матрица:{' '}
                        {match.matrixVersion}
                      </p>
                    </div>
                    <VerdictBadge verdict={match.verdict} />
                  </header>

                  <div className="two-columns">
                    <div>
                      <h4>Уже есть</h4>
                      {match.matchedCriteria.length > 0 ? (
                        <ul className="compact-list">
                          {match.matchedCriteria.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="muted">Подтверждённых критериев пока нет.</p>
                      )}
                    </div>
                    <div>
                      <h4>Не хватает</h4>
                      {match.missingEvidence.length > 0 ? (
                        <ul className="compact-list">
                          {match.missingEvidence.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="muted">Пробелов не найдено.</p>
                      )}
                    </div>
                  </div>

                  {match.evidenceQuotes.length > 0 && (
                    <div className="quotes">
                      <h4>Цитаты из задачи</h4>
                      <ul className="compact-list">
                        {match.evidenceQuotes.map((quote) => (
                          <li key={quote}>{quote}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <footer className="card-footer">
                    <a
                      className={isPrimary ? 'btn primary' : 'btn secondary'}
                      href={evidenceHash(task.taskId, match.competenceId)}
                    >
                      {isPrimary ? 'Открыть пакет доказательств' : 'Открыть пакет'}
                    </a>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="two-columns">
        <section className="section">
          <h2>Описание задачи</h2>
          <p className="pre-wrap">{task.description || 'Описание не заполнено.'}</p>
          {safeTaskUrl && (
            <p>
              <a href={safeTaskUrl} target="_blank" rel="noopener noreferrer">
                Ссылка на задачу
              </a>
            </p>
          )}
          <h3>Критерии приёмки</h3>
          {task.acceptanceCriteria.length > 0 ? (
            <ul className="compact-list">
              {task.acceptanceCriteria.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">Критерии приёмки не указаны.</p>
          )}
        </section>

        <section className="section">
          <h2>Артефакты</h2>
          {task.artifacts.length > 0 ? (
            <ul className="artifact-list">
              {task.artifacts.map((artifact, index) => (
                <ArtifactItem key={`${artifact.type}-${artifact.label ?? index}`} artifact={artifact} />
              ))}
            </ul>
          ) : (
            <p className="muted">Артефакты не указаны.</p>
          )}
        </section>
      </div>
    </div>
  );
}
