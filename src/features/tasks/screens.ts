import type { IsoDate } from './dates';
import type { ListFields, TaskFields } from './model';
import type { QuickAddResult } from './quickAdd';
import { anytimeView, listView, logbookView, search, todayView, upcomingView } from './views';

/**
 * What each screen shows, as data: a list of sections with a heading key and tasks. Headings are
 * keys, not words, so each skin can name them its own way.
 */

export type ViewKey = 'inbox' | 'today' | 'upcoming' | 'anytime' | 'logbook';
export const VIEW_KEYS: readonly ViewKey[] = ['inbox', 'today', 'upcoming', 'anytime', 'logbook'];

export type Screen =
  | { kind: 'view'; view: ViewKey }
  | { kind: 'list'; listId: string }
  | { kind: 'search'; query: string };

export type Heading =
  | { kind: 'overdue' }
  | { kind: 'today' }
  | { kind: 'date'; date: IsoDate }
  | { kind: 'later' }
  | { kind: 'list'; listId: string }
  | { kind: 'done' }
  | { kind: 'finished' };

export type Section<T> = {
  key: string;
  heading: Heading | null;
  tasks: T[];
  /** Manual order applies (drag and Alt+arrow keys). */
  reorderable: boolean;
  /** Starts collapsed (finished tasks in a list). */
  collapsed: boolean;
};

const section = <T>(
  key: string,
  heading: Heading | null,
  tasks: T[],
  opts: Partial<Pick<Section<T>, 'reorderable' | 'collapsed'>> = {},
): Section<T> => ({ key, heading, tasks, reorderable: false, collapsed: false, ...opts });

/** The list behind a screen, if it shows exactly one list. */
export function listIdOf(screen: Screen, inboxId: string | null): string | null {
  if (screen.kind === 'list') return screen.listId;
  if (screen.kind === 'view' && screen.view === 'inbox') return inboxId;
  return null;
}

export function sectionsFor<T extends TaskFields>(
  screen: Screen,
  tasks: readonly T[],
  lists: readonly ListFields[],
  today: IsoDate,
): Section<T>[] {
  const inboxId = lists.find((l) => l.is_inbox)?.id ?? null;
  const oneList = listIdOf(screen, inboxId);

  if (oneList) {
    const { open, done } = listView(tasks, oneList);
    return [
      section('open', null, open, { reorderable: true }),
      section('done', { kind: 'done' }, done, { collapsed: true }),
    ].filter((s) => s.tasks.length > 0 || s.key === 'open');
  }

  if (screen.kind === 'search') {
    return [section('results', null, search(tasks, screen.query))];
  }
  if (screen.kind !== 'view') return []; // A list with no match (handled above).

  switch (screen.view) {
    case 'today': {
      const v = todayView(tasks, today);
      return [
        section('overdue', { kind: 'overdue' }, v.overdue),
        section('today', v.overdue.length ? { kind: 'today' } : null, v.today),
        section('finished', { kind: 'finished' }, v.finished),
      ].filter((s) => s.tasks.length > 0);
    }
    case 'upcoming': {
      const v = upcomingView(tasks, today);
      return [
        ...v.days.map((d) => section(d.date, { kind: 'date', date: d.date }, d.tasks)),
        ...(v.later.length ? [section('later', { kind: 'later' }, v.later)] : []),
      ];
    }
    case 'anytime': {
      const order = lists.filter((l) => !l.deleted_at).map((l) => l.id);
      return anytimeView(tasks, order).map((g) =>
        section(g.listId, { kind: 'list', listId: g.listId }, g.tasks),
      );
    }
    case 'logbook':
      return logbookView(tasks).map((d) =>
        section(d.date, { kind: 'date', date: d.date }, d.tasks),
      );
    default:
      return [];
  }
}

/** True when there is nothing to show (drives the empty state). */
export const isEmpty = (sections: readonly Section<unknown>[]) =>
  sections.every((s) => s.tasks.length === 0);

/**
 * Where a quick-added task goes. A `#list` in the text wins, then the list on screen, then the
 * Inbox. The Today view dates new tasks today, and a time with no date means today.
 */
export function quickAddTarget(
  screen: Screen,
  parsed: Pick<QuickAddResult, 'listId' | 'date' | 'time'>,
  inboxId: string,
  today: IsoDate,
): { listId: string; date: IsoDate | null } {
  const listId = parsed.listId ?? listIdOf(screen, inboxId) ?? inboxId;
  const onToday = screen.kind === 'view' && screen.view === 'today';
  const date = parsed.date ?? (onToday || parsed.time ? today : null);
  return { listId, date };
}

/** Screens a new task can't appear on right away (so the UI can say where it went). */
export function showsTask(
  screen: Screen,
  task: Pick<TaskFields, 'list_id'>,
  date: IsoDate | null,
  inboxId: string,
  today: IsoDate,
): boolean {
  const one = listIdOf(screen, inboxId);
  if (one) return task.list_id === one;
  if (screen.kind !== 'view') return false;
  switch (screen.view) {
    case 'today':
      return !!date && date <= today;
    case 'upcoming':
      return !!date && date > today;
    case 'anytime':
      return true;
    default:
      return false;
  }
}
