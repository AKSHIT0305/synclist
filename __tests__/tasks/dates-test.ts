import { describe, expect, it } from 'vitest';

import { addDays, dueDateOf, dueLabel, dueTimeOf, makeDue, nextDue } from '@/features/tasks/dates';

const TODAY = '2026-12-01'; // a Tuesday

describe('makeDue / dueDateOf / dueTimeOf', () => {
  it('stores a date-only due at UTC midnight and reads it back unchanged', () => {
    const due = makeDue('2026-12-12');
    expect(due).toEqual({ due_at: '2026-12-12T00:00:00.000Z', due_has_time: false });
    expect(dueDateOf(due)).toBe('2026-12-12');
    expect(dueTimeOf(due)).toBeNull();
  });

  it('stores a timed due as an instant and reads it back in local time', () => {
    const due = makeDue('2026-12-12', '17:30');
    expect(due.due_has_time).toBe(true);
    expect(dueDateOf(due)).toBe('2026-12-12');
    expect(dueTimeOf(due)).toBe('17:30');
  });

  it('handles no due date', () => {
    expect(makeDue(null)).toEqual({ due_at: null, due_has_time: false });
    expect(dueDateOf({ due_at: null, due_has_time: false })).toBeNull();
  });
});

describe('addDays', () => {
  it('crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('dueLabel', () => {
  it('names nearby days', () => {
    expect(dueLabel(TODAY, TODAY)).toBe('Today');
    expect(dueLabel('2026-12-02', TODAY)).toBe('Tomorrow');
    expect(dueLabel('2026-11-30', TODAY)).toBe('Yesterday');
  });

  it('uses the weekday within the week and a short date beyond it', () => {
    expect(dueLabel('2026-12-04', TODAY, 'en-GB')).toBe('Friday');
    expect(dueLabel('2026-12-12', TODAY, 'en-GB')).toMatch(/12 Dec/);
  });
});

describe('nextDue', () => {
  it('daily: the day after today, even when the task was overdue', () => {
    expect(nextDue('2026-11-25', 'daily', TODAY)).toBe('2026-12-02');
  });

  it('weekdays: skips the weekend', () => {
    expect(nextDue('2026-12-04', 'weekdays', '2026-12-04')).toBe('2026-12-07');
  });

  it('weekly: keeps the weekday', () => {
    expect(nextDue('2026-11-20', 'weekly', TODAY)).toBe('2026-12-04');
  });

  it('monthly: keeps the day, falling back to the last day of short months', () => {
    expect(nextDue('2026-10-31', 'monthly', '2026-10-31')).toBe('2026-11-30');
    expect(nextDue('2026-10-31', 'monthly', TODAY)).toBe('2026-12-31');
  });

  it('starts from today when the task had no date', () => {
    expect(nextDue(null, 'daily', TODAY)).toBe('2026-12-02');
  });
});
