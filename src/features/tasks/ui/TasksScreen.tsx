import { Menu, Trash2 } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { useDb } from '@/db/context';
import { useLists, useStepCounts, useTasks } from '@/db/hooks';
import type { LocalList } from '@/db/schema';
import { spring } from '@/ui/motionTokens';
import { useCopy } from '@/ui/skins';
import { showToast } from '@/ui/toast';

import { fromIsoDate } from '../dates';
import { isEmpty, listIdOf, sectionsFor, type Screen } from '../screens';
import { QuickAdd } from './QuickAdd';
import { TaskSections } from './TaskSections';
import { useUi } from './uiStore';
import { useToday } from './useToday';

/** One screen of tasks: a smart view, a list, or search results. */
export function TasksScreen({ screen }: { screen: Screen }) {
  const copy = useCopy();
  const lists = useLists();
  const tasks = useTasks();
  const stepCounts = useStepCounts();
  const today = useToday();
  const [, setParams] = useSearchParams();
  const setNavOpen = useUi((s) => s.setNavOpen);

  const inbox = lists?.find((l) => l.is_inbox);
  if (!lists || !tasks || !inbox) return <ScreenSkeleton />;

  const oneListId = listIdOf(screen, inbox.id);
  const list = oneListId ? lists.find((l) => l.id === oneListId) : undefined;
  if (oneListId && !list) return <ListNotFound />;

  const sections = sectionsFor(screen, tasks, lists, today);
  const emptyKey =
    screen.kind === 'view' ? screen.view : screen.kind === 'list' ? 'list' : 'search';
  const [emptyTitle, emptyBody] = copy.empty[emptyKey];
  const canAdd = !(
    screen.kind === 'search' ||
    (screen.kind === 'view' && screen.view === 'logbook')
  );
  const openTask = (id: string) =>
    setParams((p) => {
      p.set('task', id);
      return p;
    });

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6 px-5 pt-6 pb-28 sm:px-8 sm:pt-10">
      <header className="flex items-start gap-3">
        <button
          type="button"
          aria-label="Open navigation"
          onClick={() => setNavOpen(true)}
          className="-ml-2 grid size-10 place-items-center rounded-full text-soft hover:bg-panel-2 md:hidden"
        >
          <Menu className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          {screen.kind === 'list' && list ? (
            <ListTitle key={`${list.id}:${list.name}`} list={list} />
          ) : (
            <m.h1
              key={emptyKey}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={spring.gentle}
              className="display-type truncate"
            >
              {screen.kind === 'view' ? copy.views[screen.view] : 'Search'}
            </m.h1>
          )}
          <p className="mt-1.5 text-sm text-soft">{subtitle(screen, today)}</p>
        </div>
        {screen.kind === 'list' && list && <DeleteListButton list={list} />}
      </header>

      {canAdd && <QuickAdd screen={screen} lists={lists} inboxId={inbox.id} today={today} />}

      <AnimatePresence mode="wait" initial={false}>
        {isEmpty(sections) ? (
          <m.div
            key="empty"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center gap-2 py-16 text-center"
          >
            <m.div
              aria-hidden="true"
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="mb-2 grid size-16 place-items-center rounded-full bg-accent/12 text-3xl"
            >
              ✓
            </m.div>
            <h2 className="text-title font-semibold">{emptyTitle}</h2>
            <p className="max-w-xs text-sm text-soft">{emptyBody}</p>
          </m.div>
        ) : (
          <m.div
            key="tasks"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <TaskSections
              sections={sections}
              lists={lists}
              today={today}
              stepCounts={stepCounts}
              showList={!oneListId}
              onOpen={openTask}
            />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function subtitle(screen: Screen, today: string): string {
  if (screen.kind === 'view' && screen.view === 'today') {
    return fromIsoDate(today).toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }
  if (screen.kind === 'search') return screen.query ? `Results for “${screen.query}”` : '';
  return '';
}

function ListTitle({ list }: { list: LocalList }) {
  const { repo } = useDb();
  const [draft, setDraft] = useState(list.name);
  return (
    <input
      aria-label="List name"
      value={draft}
      maxLength={80}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const name = draft.trim();
        if (name && name !== list.name) void repo.updateList(list.id, { name });
        else setDraft(list.name);
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      readOnly={list.is_inbox}
      className="display-type w-full truncate bg-transparent outline-none focus:underline focus:decoration-accent focus:decoration-2 focus:underline-offset-8"
    />
  );
}

function DeleteListButton({ list }: { list: LocalList }) {
  const { repo } = useDb();
  const navigate = useNavigate();
  if (list.is_inbox) return null;
  return (
    <button
      type="button"
      aria-label={`Delete list “${list.name}”`}
      onClick={async () => {
        if (!(await repo.deleteList(list.id))) return;
        void navigate('/today');
        showToast({
          message: `Deleted “${list.name}”`,
          action: {
            label: 'Undo',
            run: () => {
              void repo.restoreList(list.id).then(() => navigate(`/list/${list.id}`));
            },
          },
        });
      }}
      className="mt-2 grid size-9 place-items-center rounded-full text-soft hover:bg-danger/10 hover:text-danger"
    >
      <Trash2 className="size-4.5" />
    </button>
  );
}

function ListNotFound() {
  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <h1 className="text-title font-semibold">This list isn’t here</h1>
      <p className="text-sm text-soft">It may have been deleted.</p>
      <Link to="/today" className="text-sm font-medium text-accent-ink hover:underline">
        Go to Today
      </Link>
    </div>
  );
}

function ScreenSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className="mx-auto flex w-full max-w-[760px] animate-pulse flex-col gap-4 px-8 pt-10"
    >
      <div className="h-10 w-48 rounded-chip bg-panel-2" />
      <div className="h-13 rounded-card bg-panel-2" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-10 rounded-card bg-panel-2/70" />
      ))}
    </div>
  );
}
