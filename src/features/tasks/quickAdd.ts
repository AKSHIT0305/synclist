import { addDays, toHourMinute, toIsoDate, type HourMinute, type IsoDate } from './dates';
import type { Priority, Repeat } from './model';

export type QuickAddResult = {
  title: string;
  date: IsoDate | null;
  time: HourMinute | null;
  repeat: Repeat | null;
  priority: Priority;
  /** A list named with `#name`, if one matched. */
  listId: string | null;
};

export type QuickAddContext = {
  now: Date;
  lists: readonly { id: string; name: string }[];
};

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const PRIORITIES: Record<string, Priority> = { '1': 'high', '2': 'medium', '3': 'low' };
const REPEAT_WORDS: Record<string, Repeat> = {
  daily: 'daily',
  everyday: 'daily',
  weekdays: 'weekdays',
  weekly: 'weekly',
  monthly: 'monthly',
};
const EVERY: Record<string, Repeat> = {
  day: 'daily',
  weekday: 'weekdays',
  weekdays: 'weekdays',
  week: 'weekly',
  month: 'monthly',
};

/** "5pm", "5:30pm", "17:30" → "17:30". */
export function parseTime(word: string): HourMinute | null {
  const ampm = word.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)$/);
  if (ampm) {
    const h12 = Number(ampm[1]);
    const m = Number(ampm[2] ?? 0);
    if (h12 < 1 || h12 > 12 || m > 59) return null;
    const h = (h12 % 12) + (ampm[3] === 'pm' ? 12 : 0);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const h24 = word.match(/^(\d{1,2}):(\d{2})$/);
  if (h24 && Number(h24[1]) < 24 && Number(h24[2]) < 60) {
    return `${h24[1]!.padStart(2, '0')}:${h24[2]}`;
  }
  return null;
}

/** The next "12 dec" on or after today; null for impossible dates such as 31 feb. */
function dayMonth(day: number, month: number, now: Date): IsoDate | null {
  const today = toIsoDate(now);
  let d = new Date(now.getFullYear(), month, day);
  if (toIsoDate(d) < today) d = new Date(now.getFullYear() + 1, month, day);
  return d.getDate() === day ? toIsoDate(d) : null;
}

function weekday(word: string): number {
  // "sun" and "sat" alone are too often real words ("sun cream"); the full names still work.
  return WEEKDAYS.findIndex(
    (d) => d === word || (d.slice(0, 3) === word && word !== 'sun' && word !== 'sat'),
  );
}

const normalise = (s: string) => s.toLowerCase().replace(/[-_]/g, ' ');

/**
 * Turns "call mum fri 5pm !1 #home" into a title plus structured fields. Recognised words are
 * removed from the title; everything else is kept as typed.
 */
export function parseQuickAdd(text: string, ctx: QuickAddContext): QuickAddResult {
  const out: QuickAddResult = {
    title: '',
    date: null,
    time: null,
    repeat: null,
    priority: 'none',
    listId: null,
  };
  const today = toIsoDate(ctx.now);
  const words = text.split(/\s+/).filter(Boolean);
  const kept: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const raw = words[i]!;
    const w = raw.toLowerCase().replace(/[,.]$/, '');
    const next = (words[i + 1] ?? '').toLowerCase();
    const next2 = (words[i + 2] ?? '').toLowerCase();

    if (w === 'today') {
      out.date = today;
      continue;
    }
    if (w === 'tonight') {
      out.date = today;
      out.time ??= '20:00';
      continue;
    }
    if (w === 'tomorrow' || w === 'tmr' || w === 'tmrw') {
      out.date = addDays(today, 1);
      continue;
    }
    if (w === 'next' && next === 'week') {
      out.date = addDays(today, 7);
      i++;
      continue;
    }
    if (w === 'in' && /^\d{1,3}$/.test(next) && /^(days?|weeks?)$/.test(next2)) {
      out.date = addDays(today, Number(next) * (next2.startsWith('week') ? 7 : 1));
      i += 2;
      continue;
    }
    const repeat = REPEAT_WORDS[w] ?? (w === 'every' ? EVERY[next] : undefined);
    if (repeat) {
      out.repeat = repeat;
      if (w === 'every') i++;
      continue;
    }
    const time = parseTime(w);
    if (time) {
      out.time = time;
      if (kept.at(-1)?.toLowerCase() === 'at') kept.pop();
      continue;
    }
    if (/^\d{1,2}$/.test(w) && next.length >= 3 && MONTHS.includes(next.slice(0, 3))) {
      const d = dayMonth(Number(w), MONTHS.indexOf(next.slice(0, 3)), ctx.now);
      if (d) {
        out.date = d;
        i++;
        continue;
      }
    }
    if (w.length >= 3 && MONTHS.includes(w.slice(0, 3)) && /^\d{1,2}$/.test(next)) {
      const d = dayMonth(Number(next), MONTHS.indexOf(w.slice(0, 3)), ctx.now);
      if (d) {
        out.date = d;
        i++;
        continue;
      }
    }
    const wd = weekday(w);
    if (wd >= 0) {
      out.date = addDays(today, (wd - ctx.now.getDay() + 7) % 7 || 7);
      continue;
    }
    const pri = w.match(/^[!p]([1-3])$/);
    if (pri) {
      out.priority = PRIORITIES[pri[1]!] ?? 'none';
      continue;
    }
    if (w.startsWith('#') && w.length > 1) {
      const wanted = normalise(w.slice(1));
      const list = ctx.lists.find((l) => normalise(l.name).startsWith(wanted));
      if (list) {
        out.listId = list.id;
        continue;
      }
    }
    kept.push(raw);
  }

  // A repeat or a time on its own still needs a day to start from.
  if (out.repeat && !out.date) out.date = today;
  if (out.time && !out.date)
    out.date = out.time <= toHourMinute(ctx.now) ? addDays(today, 1) : today;
  out.title = kept.join(' ');
  return out;
}
