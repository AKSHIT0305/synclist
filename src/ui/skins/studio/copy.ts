import type { SkinCopy } from '../types';

/** Studio's words. Other skins (Phase 3) rename views and cheers; behaviour never changes. */
export const studioCopy: SkinCopy = {
  views: {
    inbox: 'Inbox',
    today: 'Today',
    upcoming: 'Upcoming',
    anytime: 'Anytime',
    logbook: 'Logbook',
  },
  headings: {
    overdue: 'Overdue',
    today: 'Today',
    later: 'Later',
    done: 'Done',
    finished: 'Done today',
  },
  addPlaceholder: 'Add a task, e.g. “call Sam fri 5pm !1”',
  cheers: ['Done', 'Nice', 'Sorted', 'Ticked'],
  empty: {
    inbox: ['Inbox zero', 'Anything you add without a list lands here.'],
    today: ['Nothing due today', 'Add something, or enjoy the space.'],
    upcoming: ['Nothing planned', 'Tasks with a future date show up here.'],
    anytime: ['All clear', 'Every open task, list by list, lives here.'],
    logbook: ['Nothing finished yet', 'Completed tasks are kept here.'],
    list: ['An empty list', 'Add the first task above.'],
    search: ['No matches', 'Try fewer words.'],
  },
};
