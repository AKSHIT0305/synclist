import { describe, expect, it } from 'vitest';

import { makeDue } from '@/features/tasks/dates';
import type { ListFields, TaskFields } from '@/features/tasks/model';
import { isEmpty, quickAddTarget, sectionsFor, showsTask } from '@/features/tasks/screens';

const TODAY = '2026-12-01';
const INBOX = 'inbox';
const lists: ListFields[] = [
  { id: INBOX, name: 'Inbox', is_inbox: true, deleted_at: null },
  { id: 'work', name: 'Work', is_inbox: false, deleted_at: null },
];

let n = 0;
function task(over: Partial<TaskFields> & { date?: string }): TaskFields {
  const { date, ...rest } = over;
  n++;
  return {
    id: `t${n}`,
    list_id: INBOX,
    title: `Task ${n}`,
    is_done: false,
    done_at: null,
    position: `a${n}`,
    ...makeDue(date ?? null),
    repeat: null,
    priority: 'none',
    created_at: '2026-11-01T00:00:00.000Z',
    deleted_at: null,
    ...rest,
  };
}

const keys = (s: { key: string; tasks: TaskFields[] }[]) =>
  s.map((x) => [x.key, x.tasks.map((t) => t.title)]);

describe('sectionsFor', () => {
  it('Today: an "Overdue" heading only when something is overdue', () => {
    const late = task({ title: 'late', date: '2026-11-29' });
    const now = task({ title: 'now', date: TODAY });
    const s = sectionsFor({ kind: 'view', view: 'today' }, [late, now], lists, TODAY);
    expect(keys(s)).toEqual([
      ['overdue', ['late']],
      ['today', ['now']],
    ]);
    expect(s[1]!.heading).toEqual({ kind: 'today' });

    const only = sectionsFor({ kind: 'view', view: 'today' }, [now], lists, TODAY);
    expect(only[0]!.heading).toBeNull();
  });

  it('a list (and the Inbox view) shows reorderable open tasks and collapsed finished ones', () => {
    const a = task({ title: 'a', list_id: 'work' });
    const b = task({
      title: 'b',
      list_id: 'work',
      is_done: true,
      done_at: '2026-12-01T09:00:00.000Z',
    });
    const s = sectionsFor({ kind: 'list', listId: 'work' }, [a, b], lists, TODAY);
    expect(keys(s)).toEqual([
      ['open', ['a']],
      ['done', ['b']],
    ]);
    expect(s[0]!.reorderable).toBe(true);
    expect(s[1]!.collapsed).toBe(true);

    const inbox = sectionsFor(
      { kind: 'view', view: 'inbox' },
      [a, task({ title: 'c' })],
      lists,
      TODAY,
    );
    expect(keys(inbox)).toEqual([['open', ['c']]]);
  });

  it('Anytime groups by list in sidebar order', () => {
    const s = sectionsFor(
      { kind: 'view', view: 'anytime' },
      [task({ title: 'w', list_id: 'work' }), task({ title: 'i' })],
      lists,
      TODAY,
    );
    expect(keys(s)).toEqual([
      [INBOX, ['i']],
      ['work', ['w']],
    ]);
  });

  it('an empty list still has its open section, so quick add has a place to land', () => {
    const s = sectionsFor({ kind: 'list', listId: 'work' }, [], lists, TODAY);
    expect(s.map((x) => x.key)).toEqual(['open']);
    expect(isEmpty(s)).toBe(true);
  });
});

describe('quickAddTarget', () => {
  const none = { listId: null, date: null, time: null };

  it('prefers #list, then the list on screen, then the Inbox', () => {
    const list = { kind: 'list', listId: 'work' } as const;
    expect(quickAddTarget(list, { ...none, listId: 'x' }, INBOX, TODAY).listId).toBe('x');
    expect(quickAddTarget(list, none, INBOX, TODAY).listId).toBe('work');
    expect(quickAddTarget({ kind: 'view', view: 'upcoming' }, none, INBOX, TODAY).listId).toBe(
      INBOX,
    );
  });

  it('dates tasks added on Today, and treats a bare time as today', () => {
    expect(quickAddTarget({ kind: 'view', view: 'today' }, none, INBOX, TODAY).date).toBe(TODAY);
    expect(quickAddTarget({ kind: 'view', view: 'anytime' }, none, INBOX, TODAY).date).toBeNull();
    expect(
      quickAddTarget({ kind: 'view', view: 'anytime' }, { ...none, time: '17:00' }, INBOX, TODAY)
        .date,
    ).toBe(TODAY);
  });
});

describe('showsTask', () => {
  it('knows when a new task lands off screen', () => {
    const upcoming = { kind: 'view', view: 'upcoming' } as const;
    expect(showsTask(upcoming, { list_id: INBOX }, '2026-12-05', INBOX, TODAY)).toBe(true);
    expect(showsTask(upcoming, { list_id: INBOX }, null, INBOX, TODAY)).toBe(false);
    expect(
      showsTask({ kind: 'list', listId: 'work' }, { list_id: INBOX }, null, INBOX, TODAY),
    ).toBe(false);
  });
});
