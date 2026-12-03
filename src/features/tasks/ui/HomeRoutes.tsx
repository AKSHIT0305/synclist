import { useParams, useSearchParams } from 'react-router';

import { DbProvider } from '@/db/DbProvider';
import { selectUserId, useAuthStore } from '@/features/auth/authStore';
import { LoadingScreen } from '@/ui/CenteredPage';

import { HomeShell } from './HomeShell';
import { TasksScreen } from './TasksScreen';

/** The signed-in user's local database around the home layout. */
export function HomeRoot() {
  const userId = useAuthStore(selectUserId);
  if (!userId) return <LoadingScreen />;
  return (
    <DbProvider userId={userId}>
      <HomeShell />
    </DbProvider>
  );
}

export function ListRoute() {
  const { listId = '' } = useParams();
  // Keyed so each list starts with fresh screen state.
  return <TasksScreen key={listId} screen={{ kind: 'list', listId }} />;
}

export function SearchRoute() {
  const [params] = useSearchParams();
  return <TasksScreen screen={{ kind: 'search', query: params.get('q') ?? '' }} />;
}
