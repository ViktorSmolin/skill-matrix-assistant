import type { ReactNode } from 'react';

/** Индикатор загрузки с объявлением для скринридеров. */
export function LoadingState({ label }: { label: string }) {
  return (
    <div className="state-panel" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  children?: ReactNode;
}

/** Алерт ошибки с кнопкой повтора и дополнительными действиями. */
export function ErrorState({ message, onRetry, children }: ErrorStateProps) {
  return (
    <div className="alert alert-error" role="alert">
      <div>
        <strong>Не удалось загрузить данные</strong>
        <p>{message}</p>
      </div>
      <div className="actions">
        {onRetry && (
          <button type="button" className="btn primary" onClick={onRetry}>
            Повторить
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  text: string;
  action?: ReactNode;
}

/** Пустое состояние экрана с заголовком, текстом и действием. */
export function EmptyState({ title, text, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <h2>{title}</h2>
      <p>{text}</p>
      {action && <div className="actions">{action}</div>}
    </div>
  );
}
