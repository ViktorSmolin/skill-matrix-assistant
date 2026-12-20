/** Страница для неизвестного hash-маршрута. */
export function NotFoundPage() {
  return (
    <div className="page">
      <section className="empty-state">
        <h1>Страница не найдена</h1>
        <p>Такого адреса нет. Вернитесь к прогрессу или задачам.</p>
        <div className="actions">
          <a className="btn primary" href="#/progress">
            К прогрессу
          </a>
          <a className="btn secondary" href="#/tasks">
            К задачам
          </a>
        </div>
      </section>
    </div>
  );
}
