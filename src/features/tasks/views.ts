import { addDays, dueDateOf, toIsoDate, type IsoDate } from './dates';
import { PRIORITY_RANK, type TaskFields } from './model';
import { byPosition } from './ordering';

/**
 * Pure grouping for the smart views. Labels are left to the UI (each theme names things its
 * own way); groups carry stable keys and the data needed to render them.
 */

const live = <T extends TaskFields>(tasks: readonly T[]) => tasks.filter((t) => !t.deleted_at);
const open = <T extends TaskFields>(tasks: readonly T[]) => live(tasks).filter((t) => !t.is_done);

/** Higher priority first, then manual order. */
export const byPriority = (a: TaskFields, b: TaskFields): number =>
  PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] || byPosition(a, b);

const byDoneDesc = (a: TaskFields, b: TaskFields): number =>
  (b.done_at ?? '').localeCompare(a.done_at ?? '');

const doneOn = (t: TaskFields): IsoDate | null =>
  t.done_at ? toIsoDate(new Date(t.done_at)) : null;

export type TodayView<T> = { overdue: T[]; today: T[]; finished: T[] };

/** Overdue and due-today open tasks, plus what was finished today from that set. */
export function todayView<T extends TaskFields>(tasks: readonly T[], today: IsoDate): TodayView<T> {
  const overdue: T[] = [];
  const now: T[] = [];
  for (const t of open(tasks)) {
    const due = dueDateOf(t);
    if (due && due < today) overdue.push(t);
    else if (due === today) now.push(t);
  }
  const finished = live(tasks)
    .filter((t) => t.is_done && doneOn(t) === today && (dueDateOf(t) ?? '9999') <= today)
    .sort(byDoneDesc);
  overdue.sort(
    (a, b) => (dueDateOf(a) ?? '').localeCompare(dueDateOf(b) ?? '') || byPriority(a, b),
  );
  return { overdue, today: now.sort(byPriority), finished };
}

export type UpcomingView<T> = { days: { date: IsoDate; tasks: T[] }[]; later: T[] };

/** Open tasks due after today: one group per day for the next `days` days, then "later". */
export function upcomingView<T extends TaskFields>(
  tasks: readonly T[],
  today: IsoDate,
  days = 7,
): UpcomingView<T> {
  const horizon = addDays(today, days);
  const byDay = new Map<IsoDate, T[]>();
  const later: T[] = [];
  const future = open(tasks)
    .map((t) => ({ t, due: dueDateOf(t) }))
    .filter((x): x is { t: T; due: IsoDate } => !!x.due && x.due > today)
    .sort((a, b) => a.due.localeCompare(b.due) || byPriority(a.t, b.t));
  for (const { t, due } of future) {
    if (due <= horizon) {
      const bucket = byDay.get(due) ?? [];
      bucket.push(t);
      byDay.set(due, bucket);
    } else later.push(t);
  }
  return { days: [...byDay].map(([date, ts]) => ({ date, tasks: ts })), later };
}

/** Open tasks grouped by list, in the given list order; empty lists are left out. */
export function anytimeView<T extends TaskFields>(
  tasks: readonly T[],
  listOrder: readonly string[],
): { listId: string; tasks: T[] }[] {
  const openTasks = open(tasks);
  return listOrder
    .map((listId) => ({
      listId,
      tasks: openTasks.filter((t) => t.list_id === listId).sort(byPosition),
    }))
    .filter((g) => g.tasks.length > 0);
}

/** Finished tasks grouped by the day they were finished, newest first. */
export function logbookView<T extends TaskFields>(
  tasks: readonly T[],
  limit = 300,
): { date: IsoDate; tasks: T[] }[] {
  const done = live(tasks)
    .filter((t) => t.is_done)
    .sort(byDoneDesc)
    .slice(0, limit);
  const byDay = new Map<IsoDate, T[]>();
  for (const t of done) {
    const day = doneOn(t) ?? '';
    const bucket = byDay.get(day) ?? [];
    bucket.push(t);
    byDay.set(day, bucket);
  }
  return [...byDay].map(([date, ts]) => ({ date, tasks: ts }));
}

/** One list: open tasks in manual order, finished tasks newest first. */
export function listView<T extends TaskFields>(
  tasks: readonly T[],
  listId: string,
): { open: T[]; done: T[] } {
  const mine = live(tasks).filter((t) => t.list_id === listId);
  return {
    open: mine.filter((t) => !t.is_done).sort(byPosition),
    done: mine.filter((t) => t.is_done).sort(byDoneDesc),
  };
}

export type Counts = {
  today: number;
  upcoming: number;
  anytime: number;
  byList: Record<string, number>;
};

/** Badge counts for the sidebar. */
export function counts(tasks: readonly TaskFields[], today: IsoDate): Counts {
  const c: Counts = { today: 0, upcoming: 0, anytime: 0, byList: {} };
  for (const t of open(tasks)) {
    c.anytime++;
    c.byList[t.list_id] = (c.byList[t.list_id] ?? 0) + 1;
    const due = dueDateOf(t);
    if (due && due <= today) c.today++;
    else if (due && due > today) c.upcoming++;
  }
  return c;
}

/** Case-insensitive title search over live tasks, open ones first. */
export function search<T extends TaskFields>(tasks: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits = live(tasks).filter((t) => t.title.toLowerCase().includes(q));
  return [...hits.filter((t) => !t.is_done).sort(byPriority), ...hits.filter((t) => t.is_done)];
}
