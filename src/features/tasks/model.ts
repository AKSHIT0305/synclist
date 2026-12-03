/**
 * Shapes the task logic works on. Field names mirror the server columns (see
 * supabase/migrations) so the local store, the sync engine and these pure functions share one
 * vocabulary.
 */

export type Priority = 'none' | 'low' | 'medium' | 'high';
export type Repeat = 'daily' | 'weekdays' | 'weekly' | 'monthly';

export const PRIORITY_RANK: Record<Priority, number> = { none: 0, low: 1, medium: 2, high: 3 };
export const REPEATS: readonly Repeat[] = ['daily', 'weekdays', 'weekly', 'monthly'];

/** The fields of a task that views, ordering and quick add need. */
export type TaskFields = {
  id: string;
  list_id: string;
  title: string;
  is_done: boolean;
  done_at: string | null;
  position: string;
  /** Timed: the instant. Date-only: `YYYY-MM-DDT00:00:00.000Z`, read as a UTC date. */
  due_at: string | null;
  due_has_time: boolean;
  repeat: Repeat | null;
  priority: Priority;
  created_at: string;
  deleted_at: string | null;
};

export type ListFields = {
  id: string;
  name: string;
  is_inbox: boolean;
  deleted_at: string | null;
};
