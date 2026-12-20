import { Layout } from './components/Layout';
import { useHashRoute } from './hooks/useHashRoute';
import { EvidencePackPage } from './pages/EvidencePackPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProgressPage } from './pages/ProgressPage';
import { TaskDetailPage } from './pages/TaskDetailPage';
import { TasksPage } from './pages/TasksPage';

/** Корневой компонент: выбирает экран по hash-маршруту. */
export function App() {
  const route = useHashRoute();

  let content;
  switch (route.name) {
    case 'progress':
      content = <ProgressPage />;
      break;
    case 'tasks':
      content = <TasksPage />;
      break;
    case 'task':
      content = <TaskDetailPage key={route.taskId} taskId={route.taskId} />;
      break;
    case 'evidence':
      content = (
        <EvidencePackPage
          key={`${route.taskId}-${route.competenceId}`}
          taskId={route.taskId}
          competenceId={route.competenceId}
        />
      );
      break;
    default:
      content = <NotFoundPage />;
  }

  return <Layout route={route}>{content}</Layout>;
}
