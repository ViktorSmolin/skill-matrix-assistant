import { useEffect, useState } from 'react';
import {
  getEvidencePack,
  getEvidencePackMarkdown,
  getEvidencePlan,
  type EvidenceLink,
} from '../api';
import { ErrorState, LoadingState } from '../components/AsyncState';
import { VerdictBadge } from '../components/StatusBadge';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { taskHash } from '../routing';
import {
  fileSafeTaskId,
  formatConfidence,
  safeHttpUrl,
} from '../utils/format';

function LinkItem({ link }: { link: EvidenceLink }) {
  const safeUrl = safeHttpUrl(link.url);
  return (
    <li>
      {safeUrl ? (
        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
          {link.title}
        </a>
      ) : (
        <>
          <span>{link.title}</span>{' '}
          <span className="muted">{link.url} (ссылка недоступна)</span>
        </>
      )}
    </li>
  );
}

/** Экран пакета доказательств: комментарий, чек-лист, действия и скачивание. */
export function EvidencePackPage({
  taskId,
  competenceId,
}: {
  taskId: string;
  competenceId: number;
}) {
  const resource = useAsyncResource(async (signal) => {
    const [plan, pack] = await Promise.all([
      getEvidencePlan(taskId, competenceId, signal),
      getEvidencePack(taskId, competenceId, signal),
    ]);
    return { plan, pack };
  }, [taskId, competenceId]);

  const [downloading, setDownloading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    setActionError(null);
    setCopyStatus('idle');
  }, [taskId, competenceId]);

  if (resource.status === 'loading') return <LoadingState label="Загружаем пакет…" />;
  if (resource.status === 'error') {
    return (
      <ErrorState message={resource.error.message} onRetry={resource.reload}>
        <a className="btn secondary" href={taskHash(taskId)}>
          ← К задаче
        </a>
      </ErrorState>
    );
  }

  const { plan, pack } = resource.data;

  async function handleDownload(): Promise<void> {
    if (downloading) return;
    setDownloading(true);
    setActionError(null);
    try {
      const markdown = await getEvidencePackMarkdown(taskId, competenceId);
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `pack-${fileSafeTaskId(taskId)}-${competenceId}.md`;
      anchor.rel = 'noopener';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setActionError('Не удалось скачать пакет. Попробуйте ещё раз.');
    } finally {
      setDownloading(false);
    }
  }

  async function handleCopy(): Promise<void> {
    if (!pack.defenseComment.trim()) return;
    if (!navigator.clipboard?.writeText) {
      setCopyStatus('error');
      return;
    }
    try {
      await navigator.clipboard.writeText(pack.defenseComment);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="Хлебные крошки">
        <a href="#/tasks">Задачи</a>
        <span aria-hidden="true">/</span>
        <a href={taskHash(taskId)}>{taskId}</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{pack.competenceId}</span>
      </nav>

      <header className="page-header">
        <div>
          <p className="eyebrow">Пакет доказательств</p>
          <h1>
            {pack.competenceId} · {pack.competenceName}
          </h1>
          <p className="muted">
            Задача {pack.taskId} · уровень: {pack.level || '—'} · матрица: {pack.matrixVersion} ·
            критерии: {pack.criteriaVersion}
          </p>
          <div className="badge-row">
            <VerdictBadge verdict={plan.verdict} />
            <span className="badge">Уверенность: {formatConfidence(plan.confidence)}</span>
          </div>
        </div>
        <div className="actions">
          <button
            type="button"
            className="btn primary"
            onClick={() => void handleDownload()}
            disabled={downloading}
          >
            {downloading ? 'Готовим файл...' : 'Скачать Markdown'}
          </button>
          <button
            type="button"
            className="btn secondary"
            onClick={() => void handleCopy()}
            disabled={!pack.defenseComment.trim()}
          >
            Скопировать комментарий
          </button>
          <a className="btn ghost" href={taskHash(taskId)}>
            ← К задаче
          </a>
        </div>
      </header>

      {actionError && (
        <p className="alert alert-error" role="alert">
          {actionError}
        </p>
      )}
      {copyStatus === 'copied' && (
        <p className="status-text" role="status">
          Скопировано
        </p>
      )}
      {copyStatus === 'error' && (
        <p className="alert alert-error" role="alert">
          Не удалось скопировать. Выделите текст вручную.
        </p>
      )}

      <section className="section panel">
        <h2>Комментарий к защите</h2>
        <p className="pre-wrap">{pack.defenseComment}</p>
      </section>

      <section className="section">
        <h2>Чек-лист критериев</h2>
        <ul className="checklist">
          {pack.criteriaChecklist.map((item, index) => (
            <li key={`${item.item}-${index}`}>
              <span
                className={
                  item.status === 'done' ? 'badge badge-success' : 'badge badge-warning'
                }
              >
                {item.status === 'done' ? 'подтверждено' : 'не подтверждено'}
              </span>
              <div>
                <p>{item.item}</p>
                <p className="muted">{item.evidence}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="two-columns">
        <section className="section">
          <h2>Что добрать</h2>
          {plan.actions.length > 0 ? (
            <ul className="compact-list">
              {plan.actions.map((action, index) => (
                <li key={`${action.action}-${index}`}>
                  {action.action}{' '}
                  <span className="muted">· ожидаемый артефакт: {action.expectedArtifact}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Пробелов нет — пакет готов к проверке.</p>
          )}
        </section>

        <section className="section">
          <h2>Файлы и ссылки</h2>
          <h3>Файлы</h3>
          {pack.files.length > 0 ? (
            <ul className="compact-list">
              {pack.files.map((file, index) => (
                <li key={`${file.name}-${index}`}>
                  {file.name} <span className="muted">({file.type})</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Файлы не указаны.</p>
          )}
          <h3>Ссылки</h3>
          {pack.links.length > 0 ? (
            <ul className="compact-list">
              {pack.links.map((link, index) => (
                <LinkItem key={`${link.url}-${index}`} link={link} />
              ))}
            </ul>
          ) : (
            <p className="muted">Ссылки не указаны.</p>
          )}
        </section>
      </div>

      <details className="details">
        <summary>Вопросы проверяющему</summary>
        {pack.questionsForApprover.length > 0 ? (
          <ul className="compact-list">
            {pack.questionsForApprover.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">Вопросов нет.</p>
        )}
      </details>

      <details className="details">
        <summary>История</summary>
        {pack.history.length > 0 ? (
          <ul className="compact-list">
            {pack.history.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">Сформирован черновик пакета.</p>
        )}
      </details>

      <details className="details">
        <summary>Источник критерия</summary>
        <dl className="source-list">
          <dt>Описание</dt>
          <dd>{pack.source.description || '—'}</dd>
          <dt>Контрольно-оценочные средства</dt>
          <dd>{pack.source.controlEvaluationTools || '—'}</dd>
          <dt>Индикатор</dt>
          <dd>{pack.source.indicator || '—'}</dd>
        </dl>
      </details>
    </div>
  );
}
