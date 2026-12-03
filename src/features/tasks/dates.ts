import type { Repeat, TaskFields } from './model';

/** A calendar date in the viewer's time zone, `YYYY-MM-DD`. */
export type IsoDate = string;
/** A wall-clock time, `HH:MM` (24 h). */
export type HourMinute = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toIsoDate(d: Date): IsoDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight of an ISO date. */
export function fromIsoDate(s: IsoDate): Date {
  const [y = 1970, m = 1, d = 1] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: IsoDate, n: number): IsoDate {
  const d = fromIsoDate(date);
  d.setDate(d.getDate() + n);
  return toIsoDate(d);
}

export function toHourMinute(d: Date): HourMinute {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * The due date as the viewer sees it. Date-only tasks are stored at UTC midnight and read in
 * UTC, so "12 Dec" stays 12 Dec for everyone on a shared list whatever their time zone. Timed
 * tasks are an instant, shown in the viewer's own zone.
 */
export function dueDateOf(t: Pick<TaskFields, 'due_at' | 'due_has_time'>): IsoDate | null {
  if (!t.due_at) return null;
  return t.due_has_time ? toIsoDate(new Date(t.due_at)) : t.due_at.slice(0, 10);
}

export function dueTimeOf(t: Pick<TaskFields, 'due_at' | 'due_has_time'>): HourMinute | null {
  return t.due_at && t.due_has_time ? toHourMinute(new Date(t.due_at)) : null;
}

/** Builds the stored columns from a date and an optional time. */
export function makeDue(
  date: IsoDate | null,
  time: HourMinute | null = null,
): Pick<TaskFields, 'due_at' | 'due_has_time'> {
  if (!date) return { due_at: null, due_has_time: false };
  if (!time) return { due_at: `${date}T00:00:00.000Z`, due_has_time: false };
  const [h = 0, m = 0] = time.split(':').map(Number);
  const local = fromIsoDate(date);
  local.setHours(h, m, 0, 0);
  return { due_at: local.toISOString(), due_has_time: true };
}

/** "Today", "Tomorrow", a weekday within the week, otherwise "Fri 12 Dec". */
export function dueLabel(date: IsoDate, today: IsoDate, locale?: string): string {
  if (date === today) return 'Today';
  if (date === addDays(today, 1)) return 'Tomorrow';
  if (date === addDays(today, -1)) return 'Yesterday';
  const diff = Math.round((fromIsoDate(date).getTime() - fromIsoDate(today).getTime()) / 864e5);
  const d = fromIsoDate(date);
  if (diff > 1 && diff < 7) return d.toLocaleDateString(locale, { weekday: 'long' });
  return d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
}

function step(d: Date, repeat: Repeat, anchorDay: number): void {
  if (repeat === 'daily') d.setDate(d.getDate() + 1);
  else if (repeat === 'weekdays') {
    do d.setDate(d.getDate() + 1);
    while (d.getDay() === 0 || d.getDay() === 6);
  } else if (repeat === 'weekly') d.setDate(d.getDate() + 7);
  else {
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(anchorDay, lastDay));
  }
}

/**
 * The next occurrence of a repeating task after it is completed: the first date after `today`
 * on the task's own rhythm, so a weekly Friday task stays on Fridays and a monthly task on the
 * 31st falls back to the last day of shorter months.
 */
export function nextDue(due: IsoDate | null, repeat: Repeat, today: IsoDate): IsoDate {
  const start = due ?? today;
  const anchorDay = fromIsoDate(start).getDate();
  const d = fromIsoDate(start);
  let guard = 0;
  do step(d, repeat, anchorDay);
  while (toIsoDate(d) <= today && guard++ < 1000);
  return toIsoDate(d);
}
