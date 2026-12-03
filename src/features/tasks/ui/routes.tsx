import { Navigate, Route } from 'react-router';

import { VIEW_KEYS } from '../screens';
import { HomeRoot, ListRoute, SearchRoute } from './HomeRoutes';
import { TasksScreen } from './TasksScreen';

/** Routes for signed-in users: `/today`, `/list/:id`, `/search?q=`… (`?task=<id>` opens a task). */
export function homeRoutes() {
  return (
    <Route element={<HomeRoot />}>
      <Route path="/" element={<Navigate to="/today" replace />} />
      {VIEW_KEYS.map((view) => (
        <Route
          key={view}
          path={`/${view}`}
          element={<TasksScreen key={view} screen={{ kind: 'view', view }} />}
        />
      ))}
      <Route path="/list/:listId" element={<ListRoute />} />
      <Route path="/search" element={<SearchRoute />} />
    </Route>
  );
}
