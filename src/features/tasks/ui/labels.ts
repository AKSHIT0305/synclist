import type { Priority, Repeat } from '../model';

export const REPEAT_LABEL: Record<Repeat, string> = {
  daily: 'Every day',
  weekdays: 'Weekdays',
  weekly: 'Every week',
  monthly: 'Every month',
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  none: 'No priority',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

/**
 * Priority colours. Only for icons and fills: as small text, medium and low priority fall below
 * 4.5:1 on white. Literal strings so Tailwind generates them.
 */
export const PRIORITY_TEXT: Record<Priority, string> = {
  none: 'text-soft',
  low: 'text-pri-low',
  medium: 'text-pri-med',
  high: 'text-pri-high',
};

/** Same colours applied to a child icon, leaving the label text in ink. */
export const PRIORITY_ICON: Record<Priority, string> = {
  none: '[&_svg]:text-soft',
  low: '[&_svg]:text-pri-low',
  medium: '[&_svg]:text-pri-med',
  high: '[&_svg]:text-pri-high',
};
