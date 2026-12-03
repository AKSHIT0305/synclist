import type { ViewKey } from '@/features/tasks/screens';

/** Everything a skin may say. Keys match `Heading['kind']` in src/features/tasks/screens.ts. */
export type SkinCopy = {
  views: Record<ViewKey, string>;
  headings: { overdue: string; today: string; later: string; done: string; finished: string };
  addPlaceholder: string;
  cheers: readonly string[];
  empty: Record<ViewKey | 'list' | 'search', readonly [title: string, body: string]>;
};
