import { describe, expect, it } from 'vitest';

import { makeDue } from '@/features/tasks/dates';
import type { TaskFields } from '@/features/tasks/model';
import { keyAtEnd, keyAtStart, keyForMove } from '@/features/tasks/ordering';
import {
  anytimeView,
  counts,
  listView,
  logbookView,
  search,
  todayView,
  upcomingView,
} from '@/features/tasks/views';

const TODAY = '2026-12-01';
let n = 0;
function task(over: Partial<TaskFields> & { due?: string | null }): TaskFields {
  const { due = null, ...rest } = over;
  n++;
  return {
    id: `t${n}`,
    list_id: 'A',
    title: `Task ${n}`,
    is_done: false,
    done_at: null,
    position: `a${n}`,
    repeat: null,
    priority: 'none',
    created_at: '2026-11-01T00:00:00.000Z',
    deleted_at: null,
    ...makeDue(due),
    ...rest,
  };
}
const ids = (ts: { id: string }[]) => ts.map((t) => t.id);

describe('todayView', () => {
  it('splits overdue and today, sorts by priority, hides deleted and undated tasks', () => {
    const late = task({ id: 'late', due: '2026-11-28' });
    const low = task({ id: 'low', due: TODAY, priority: 'low' });
    const high = task({ id: 'high', due: TODAY, priority: 'high' });
    const gone = task({ id: 'gone', due: TODAY, deleted_at: '2026-12-01T01:00:00Z' });
    const someday = task({ id: 'someday' });
    const v = todayView([late, low, high, gone, someday], TODAY);
    expect(ids(v.overdue)).toEqual(['late']);
    expect(ids(v.today)).toEqual(['high', 'low']);
  });

  it('lists tasks finished today that were due by today', () => {
    const doneNow = new Date(2026, 11, 1, 9, 0).toISOString();
    const finished = task({ id: 'fin', due: TODAY, is_done: true, done_at: doneNow });
    const futureDone = task({ id: 'fut', due: '2026-12-05', is_done: true, done_at: doneNow });
    expect(ids(todayView([finished, futureDone], TODAY).finished)).toEqual(['fin']);
  });
});

describe('upcomingView', () => {
  it('groups the next week by day and puts the rest in later', () => {
    const v = upcomingView(
      [
        task({ id: 'd3', due: '2026-12-03' }),
        task({ id: 'd2', due: '2026-12-02' }),
        task({ id: 'd2b', due: '2026-12-02', priority: 'high' }),
        task({ id: 'far', due: '2026-12-20' }),
        task({ id: 'now', due: TODAY }),
      ],
      TODAY,
    );
    expect(v.days.map((d) => [d.date, ids(d.tasks)])).toEqual([
      ['2026-12-02', ['d2b', 'd2']],
      ['2026-12-03', ['d3']],
    ]);
    expect(ids(v.later)).toEqual(['far']);
  });
});

describe('anytimeView, listView, logbookView', () => {
  const a1 = task({ id: 'a1', list_id: 'A', position: 'a1' });
  const a0 = task({ id: 'a0', list_id: 'A', position: 'a0' });
  const b1 = task({ id: 'b1', list_id: 'B' });
  const d1 = task({ id: 'd1', list_id: 'A', is_done: true, done_at: '2026-11-30T10:00:00Z' });
  const d2 = task({ id: 'd2', list_id: 'A', is_done: true, done_at: '2026-12-01T03:00:00Z' });
  const all = [a1, a0, b1, d1, d2];

  it('anytime follows the list order and skips empty lists', () => {
    expect(anytimeView(all, ['B', 'C', 'A']).map((g) => [g.listId, ids(g.tasks)])).toEqual([
      ['B', ['b1']],
      ['A', ['a0', 'a1']],
    ]);
  });

  it('a list shows open tasks by position and done tasks newest first', () => {
    const v = listView(all, 'A');
    expect(ids(v.open)).toEqual(['a0', 'a1']);
    expect(ids(v.done)).toEqual(['d2', 'd1']);
  });

  it('the logbook groups finished tasks by day, newest first', () => {
    expect(logbookView(all).flatMap((g) => ids(g.tasks))).toEqual(['d2', 'd1']);
  });
});

describe('counts and search', () => {
  it('counts open tasks per view and list', () => {
    const c = counts(
      [
        task({ list_id: 'A', due: '2026-11-30' }),
        task({ list_id: 'A', due: TODAY }),
        task({ list_id: 'B', due: '2026-12-09' }),
        task({ list_id: 'B' }),
        task({ list_id: 'B', is_done: true, done_at: '2026-12-01T01:00:00Z' }),
      ],
      TODAY,
    );
    expect(c).toEqual({ today: 2, upcoming: 1, anytime: 4, byList: { A: 2, B: 2 } });
  });

  it('finds titles case-insensitively, open first', () => {
    const hits = search(
      [
        task({ id: 'x', title: 'Milk', is_done: true, done_at: '2026-12-01T01:00:00Z' }),
        task({ id: 'y', title: 'oat milk' }),
        task({ id: 'z', title: 'bread' }),
      ],
      'MILK',
    );
    expect(ids(hits)).toEqual(['y', 'x']);
    expect(search([], '  ')).toEqual([]);
  });
});

describe('ordering keys', () => {
  it('creates keys before, after and between existing ones', () => {
    const keys = ['a0', 'a1', 'a2'];
    expect(keyAtStart(keys) < 'a0').toBe(true);
    expect(keyAtEnd(keys) > 'a2').toBe(true);
    expect(keyAtStart([])).toBe(keyAtEnd([]));
  });

  it('gives a moved item a key that sorts into its new slot', () => {
    const keys = ['a0', 'a1', 'a2', 'a3'];
    const moved = keyForMove(keys, 3, 1); // a3 dropped between a0 and a1
    expect(moved > 'a0' && moved < 'a1').toBe(true);
    const toEnd = keyForMove(keys, 0, 3); // a0 dropped after a3
    expect(toEnd > 'a3').toBe(true);
  });
});
