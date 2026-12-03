import { useLiveQuery } from 'dexie-react-hooks';

import { byPosition } from '@/features/tasks/ordering';

import { useDb } from './context';
import type { LocalList, LocalNote, LocalStep, LocalTask } from './schema';

/**
 * Live reads. Each hook re-renders when the underlying rows change, including changes made by
 * another window of the app (same IndexedDB). `undefined` means "still loading".
 */

/** Live lists in sidebar order, Inbox first. */
export function useLists(): LocalList[] | undefined {
  const { db } = useDb();
  return useLiveQuery(async () => {
    const lists = (await db.lists.orderBy('sort_key').toArray()).filter((l) => !l.deleted_at);
    return [...lists.filter((l) => l.is_inbox), ...lists.filter((l) => !l.is_inbox)];
  }, [db]);
}

/** Every live task in a live list. Views are computed from this in memory. */
export function useTasks(): LocalTask[] | undefined {
  const { db } = useDb();
  return useLiveQuery(async () => {
    const live = new Set((await db.lists.toArray()).filter((l) => !l.deleted_at).map((l) => l.id));
    return (await db.tasks.toArray()).filter((t) => !t.deleted_at && live.has(t.list_id));
  }, [db]);
}

export function useTask(id: string | null): LocalTask | null | undefined {
  const { db } = useDb();
  return useLiveQuery(async () => (id ? ((await db.tasks.get(id)) ?? null) : null), [db, id]);
}

export function useSteps(taskId: string | null): LocalStep[] | undefined {
  const { db } = useDb();
  return useLiveQuery(
    async () =>
      taskId
        ? (await db.task_steps.where('task_id').equals(taskId).toArray())
            .filter((s) => !s.deleted_at)
            .sort(byPosition)
        : [],
    [db, taskId],
  );
}

export function useNote(taskId: string | null): LocalNote | null | undefined {
  const { db } = useDb();
  return useLiveQuery(
    async () => (taskId ? ((await db.task_notes.get(taskId)) ?? null) : null),
    [db, taskId],
  );
}

export type StepCount = { done: number; total: number };

/** Step progress per task, for the "2/5" chip on each row. One query for the whole screen. */
export function useStepCounts(): Map<string, StepCount> | undefined {
  const { db } = useDb();
  return useLiveQuery(async () => {
    const counts = new Map<string, StepCount>();
    for (const s of await db.task_steps.toArray()) {
      if (s.deleted_at) continue;
      const c = counts.get(s.task_id) ?? { done: 0, total: 0 };
      c.total++;
      if (s.is_done) c.done++;
      counts.set(s.task_id, c);
    }
    return counts;
  }, [db]);
}
