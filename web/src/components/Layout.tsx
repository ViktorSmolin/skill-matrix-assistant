import type { ReactNode } from 'react';
import type { Route } from '../routing';

interface LayoutProps {
  route: Route;
  children: ReactNode;
}

/** Оболочка приложения: шапка, навигация и основная область. */
export function Layout({ route, children }: LayoutProps) {
  const progressActive = route.name === 'progress';
  const tasksActive =
    route.name === 'tasks' || route.name === 'task' || route.name === 'evidence';

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Перейти к содержимому
      </a>
      <header className="app-topbar">
        <a className="brand" href="#/progress">
          Skill Matrix Assistant
        </a>
        <nav className="app-nav" aria-label="Основная навигация">
          <a
            className={progressActive ? 'nav-link active' : 'nav-link'}
            href="#/progress"
            aria-current={progressActive ? 'page' : undefined}
          >
            Прогресс
          </a>
          <a
            className={tasksActive ? 'nav-link active' : 'nav-link'}
            href="#/tasks"
            aria-current={tasksActive ? 'page' : undefined}
          >
            Задачи
          </a>
        </nav>
      </header>
      <main id="main-content" className="app-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
