import { Link } from 'react-router';

import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';

import type { ListSummary } from './types';

export type ListsHomePageProps = {
  lists: ListSummary[];
  me: { name: string; avatarUrl: string | null };
  /** Undefined until Phase 2, which keeps the button disabled. */
  onCreateList?: () => void;
};

export function ListsHomePage({ lists, me, onCreateList }: ListsHomePageProps) {
  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Your lists</h1>
        <div className="flex items-center gap-2">
          <Button onClick={onCreateList} disabled={!onCreateList}>
            New list
          </Button>
          <Link
            to="/settings"
            aria-label="Settings"
            className="rounded-full focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Avatar name={me.name} url={me.avatarUrl} size={36} />
          </Link>
        </div>
      </header>

      {lists.length === 0 ? (
        <section className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
          <h2 className="text-lg font-medium">No lists yet</h2>
          <p className="max-w-xs text-sm text-neutral-600 dark:text-neutral-400">
            Create a list, then pin it to your desktop as a widget.
          </p>
        </section>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {lists.map((list) => (
            <li
              key={list.id}
              className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <span className="mr-2">{list.emoji}</span>
              <span className="font-medium">{list.name}</span>
              <p className="mt-1 text-sm text-neutral-500">{list.openCount} open</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
