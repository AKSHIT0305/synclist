import {
  BookCheck,
  CalendarDays,
  Inbox,
  Layers,
  Plus,
  Search,
  Star,
  type LucideIcon,
} from 'lucide-react';
import { m } from 'motion/react';
import type { ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router';

import { useLists, useTasks } from '@/db/hooks';
import { useMyProfile } from '@/features/profile/useMyProfile';
import { cn } from '@/lib/utils';
import { Avatar } from '@/ui/Avatar';
import { spring } from '@/ui/motionTokens';
import { useCopy } from '@/ui/skins';

import type { ViewKey } from '../screens';
import { counts as countTasks } from '../views';
import { NewListDialog } from './NewListDialog';
import { SEARCH_ID, useUi } from './uiStore';
import { useToday } from './useToday';

const VIEW_ICONS: Record<ViewKey, LucideIcon> = {
  inbox: Inbox,
  today: Star,
  upcoming: CalendarDays,
  anytime: Layers,
  logbook: BookCheck,
};

export function Sidebar() {
  const copy = useCopy();
  const lists = useLists();
  const tasks = useTasks();
  const today = useToday();
  const profile = useMyProfile().data;
  const setNavOpen = useUi((s) => s.setNavOpen);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();

  const inbox = lists?.find((l) => l.is_inbox);
  const c = tasks ? countTasks(tasks, today) : null;
  const badge: Record<ViewKey, number | null> = {
    inbox: inbox && c ? (c.byList[inbox.id] ?? 0) : null,
    today: c?.today ?? null,
    upcoming: c?.upcoming ?? null,
    anytime: c?.anytime ?? null,
    logbook: null,
  };
  const close = () => setNavOpen(false);

  return (
    <nav aria-label="Lists and views" className="flex h-full w-full flex-col gap-4 p-3">
      <div className="flex items-center gap-2 px-2 pt-1">
        <span className="grid size-7 place-items-center rounded-lg bg-accent font-bold text-on-accent">
          ✓
        </span>
        <span className="text-[17px] font-bold tracking-tight">SyncList</span>
      </div>

      <label className="flex h-9 items-center gap-2 rounded-chip bg-panel-2 px-2.5 text-soft focus-within:ring-2 focus-within:ring-accent/40">
        <Search className="size-4" aria-hidden="true" />
        <input
          id={SEARCH_ID}
          type="search"
          placeholder="Search"
          aria-label="Search tasks"
          value={pathname === '/search' ? (params.get('q') ?? '') : ''}
          onChange={(e) => {
            const q = e.target.value;
            void navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/today', {
              replace: pathname === '/search',
            });
          }}
          className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-soft"
        />
      </label>

      <ul className="flex flex-col gap-0.5">
        {(['inbox', 'today', 'upcoming', 'anytime', 'logbook'] as const).map((v) => {
          const Icon = VIEW_ICONS[v];
          return (
            <li key={v}>
              <NavItem to={`/${v}`} onClick={close} count={badge[v]}>
                <Icon className="size-[18px]" aria-hidden="true" />
                {copy.views[v]}
              </NavItem>
            </li>
          );
        })}
      </ul>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-1 flex items-center justify-between px-3">
          <h2 className="text-meta font-semibold tracking-wide text-soft uppercase">Lists</h2>
          <NewListDialog>
            <button
              type="button"
              aria-label="New list"
              className="grid size-6 place-items-center rounded-full text-soft hover:bg-panel-2 hover:text-ink"
            >
              <Plus className="size-4" />
            </button>
          </NewListDialog>
        </div>
        <ul className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
          {lists
            ?.filter((l) => !l.is_inbox)
            .map((l) => (
              <li key={l.id}>
                <NavItem to={`/list/${l.id}`} onClick={close} count={c?.byList[l.id] ?? 0}>
                  <span
                    aria-hidden="true"
                    className="ml-1 size-2.5 rounded-full"
                    style={{ background: l.color }}
                  />
                  <span className="truncate">{l.name}</span>
                </NavItem>
              </li>
            ))}
        </ul>
      </div>

      <Link
        to="/settings"
        onClick={close}
        className="flex items-center gap-2.5 rounded-chip px-2 py-1.5 text-sm hover:bg-panel-2"
      >
        <Avatar name={profile?.display_name ?? ''} url={profile?.avatar_url ?? null} size={28} />
        <span className="truncate">{profile?.display_name || 'Settings'}</span>
      </Link>
    </nav>
  );
}

function NavItem({
  to,
  count,
  onClick,
  children,
}: {
  to: string;
  count: number | null;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'relative flex h-9 items-center gap-2.5 rounded-chip px-3 text-sm font-medium transition-colors',
          isActive ? 'text-ink' : 'text-soft hover:bg-panel-2/70 hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <m.span
              layoutId="nav-active"
              transition={spring.snappy}
              className="absolute inset-0 rounded-chip bg-panel-2 shadow-1"
            />
          )}
          <span className="relative flex min-w-0 flex-1 items-center gap-2.5">{children}</span>
          {!!count && <span className="relative text-meta text-soft tabular-nums">{count}</span>}
        </>
      )}
    </NavLink>
  );
}
