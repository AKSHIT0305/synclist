import { describe, expect, it } from 'vitest';

import { parseQuickAdd, parseTime } from '@/features/tasks/quickAdd';

// Tuesday 1 December 2026, 10:00 local time.
const now = new Date(2026, 11, 1, 10, 0);
const lists = [
  { id: 'l-groc', name: 'Groceries' },
  { id: 'l-home', name: 'Home stuff' },
];
const parse = (text: string) => parseQuickAdd(text, { now, lists });

describe('parseQuickAdd', () => {
  it('keeps plain text as the title', () => {
    expect(parse('  buy   milk ')).toMatchObject({
      title: 'buy milk',
      date: null,
      priority: 'none',
    });
  });

  it('reads relative days, priority and list', () => {
    expect(parse('buy milk tomorrow !1 #groc')).toEqual({
      title: 'buy milk',
      date: '2026-12-02',
      time: null,
      repeat: null,
      priority: 'high',
      listId: 'l-groc',
    });
  });

  it('reads a weekday with a time and drops "at"', () => {
    expect(parse('call mum fri at 5pm')).toMatchObject({
      title: 'call mum',
      date: '2026-12-04',
      time: '17:00',
    });
  });

  it('reads day-month in either order', () => {
    expect(parse('dentist 12 dec 10am').date).toBe('2026-12-12');
    expect(parse('dentist dec 12').date).toBe('2026-12-12');
  });

  it('rolls a past day-month into next year and ignores impossible dates', () => {
    expect(parse('renew 5 jan').date).toBe('2027-01-05');
    expect(parse('party 31 feb')).toMatchObject({ title: 'party 31 feb', date: null });
  });

  it('reads "next week" and "in N days/weeks"', () => {
    expect(parse('review next week').date).toBe('2026-12-08');
    expect(parse('read in 3 days').date).toBe('2026-12-04');
    expect(parse('plan in 2 weeks').date).toBe('2026-12-15');
  });

  it('reads repeats and gives them a start date', () => {
    expect(parse('standup every weekday 9:30')).toMatchObject({
      title: 'standup',
      repeat: 'weekdays',
      date: '2026-12-01',
      time: '09:30',
    });
    expect(parse('pay rent monthly')).toMatchObject({ repeat: 'monthly', date: '2026-12-01' });
  });

  it('puts a time that has already passed today on tomorrow', () => {
    expect(parse('stretch 8am')).toMatchObject({ date: '2026-12-02', time: '08:00' });
    expect(parse('stretch 6pm')).toMatchObject({ date: '2026-12-01', time: '18:00' });
  });

  it('does not treat "sun" or "sat" alone as days, nor unknown lists as tags', () => {
    expect(parse('buy sun cream').title).toBe('buy sun cream');
    expect(parse('fix #bug now')).toMatchObject({ title: 'fix #bug now', listId: null });
  });

  it('maps !1-!3 and p1-p3 to priorities', () => {
    expect(parse('a !2').priority).toBe('medium');
    expect(parse('a p3').priority).toBe('low');
  });
});

describe('parseTime', () => {
  it.each([
    ['5pm', '17:00'],
    ['12am', '00:00'],
    ['12pm', '12:00'],
    ['9:05am', '09:05'],
    ['17:45', '17:45'],
    ['13pm', null],
    ['24:00', null],
    ['5', null],
  ])('%s → %s', (input, expected) => {
    expect(parseTime(input)).toBe(expected);
  });
});
