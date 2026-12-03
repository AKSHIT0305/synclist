import { CalendarDays, Clock, Flag, ListChecks, Repeat as RepeatIcon, Trash2 } from 'lucide-react';
import { animate, m, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';

import type { StepCount } from '@/db/hooks';
import type { LocalList, LocalTask } from '@/db/schema';
import { cn } from '@/lib/utils';
import { celebrate } from '@/ui/celebrate';
import { Checkbox } from '@/ui/Checkbox';
import { prefersReducedMotion } from '@/ui/motionTokens';
import { useCopy } from '@/ui/skins';

import { dueDateOf, dueLabel, dueTimeOf, type IsoDate } from '../dates';
import { PRIORITY_LABEL, PRIORITY_TEXT, REPEAT_LABEL } from './labels';
import { useTaskActions } from './useTaskActions';

export type TaskRowProps = {
  task: LocalTask;
  today: IsoDate;
  /** Shown as a chip in views that mix lists. */
  list?: LocalList;
  steps?: StepCount;
  onOpen: (id: string) => void;
  /** Drag grip, for rows in a manually ordered list. */
  handle?: ReactNode;
  /** Alt+↑ / Alt+↓. */
  onKeyMove?: (direction: -1 | 1) => void;
  /** The section already says this date ("Today", a day in Upcoming): show only the time. */
  groupDate?: IsoDate | null;
};

const SWIPE_DELETE_PX = 96;
const COMPLETE_DELAY_MS = 420;

export function TaskRow({
  task,
  today,
  list,
  steps,
  onOpen,
  handle,
  onKeyMove,
  groupDate,
}: TaskRowProps) {
  const actions = useTaskActions();
  const copy = useCopy();
  const [completing, setCompleting] = useState(false);
  const x = useMotionValue(0);
  const trashOpacity = useTransform(x, [-SWIPE_DELETE_PX, -24, 0], [1, 0.4, 0]);

  const done = task.is_done || completing;
  const due = dueDateOf(task);
  const time = dueTimeOf(task);
  const overdue = !task.is_done && !!due && due < today;

  function onCheck(event: MouseEvent<HTMLButtonElement>) {
    if (task.is_done) {
      void actions.toggleDone(task, today);
      return;
    }
    const r = event.currentTarget.getBoundingClientRect();
    const word = copy.cheers[Math.floor(Math.random() * copy.cheers.length)];
    celebrate(r.left + r.width / 2, r.top + r.height / 2, word);
    setCompleting(true);
    // Let the tick and strike-through play before the row leaves the list.
    const delay = prefersReducedMotion() ? 0 : COMPLETE_DELAY_MS;
    // Clear the local state afterwards: Undo can bring this same row back.
    setTimeout(() => {
      void actions.toggleDone(task, today).finally(() => setCompleting(false));
    }, delay);
  }

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -SWIPE_DELETE_PX || info.velocity.x < -700) {
      void animate(x, -480, { duration: 0.18 }).then(() => actions.remove(task));
    } else {
      void animate(x, 0, { type: 'spring', stiffness: 500, damping: 34 });
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && onKeyMove) {
      event.preventDefault();
      onKeyMove(event.key === 'ArrowUp' ? -1 : 1);
    } else if (event.key === 'Delete') {
      event.preventDefault();
      void actions.remove(task);
    }
  }

  return (
    <div className="relative overflow-hidden rounded-card">
      <m.div
        aria-hidden="true"
        style={{ opacity: trashOpacity }}
        className="absolute inset-0 flex items-center justify-end rounded-card bg-danger pr-5 text-white"
      >
        <Trash2 className="size-5" />
      </m.div>
      <m.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0.6, right: 0.04 }}
        dragSnapToOrigin={false}
        onDragEnd={onDragEnd}
        style={{ x }}
        className={cn(
          'group relative flex items-start gap-3 rounded-card bg-panel px-3 py-2.5 transition-colors',
          'hover:bg-panel-2/70',
        )}
      >
        {handle}
        <Checkbox
          checked={done}
          onToggle={onCheck}
          priority={task.priority}
          label={done ? `Mark “${task.title}” as not done` : `Complete “${task.title}”`}
          className="mt-0.5"
        />
        <button
          type="button"
          onClick={() => onOpen(task.id)}
          onKeyDown={onKeyDown}
          aria-keyshortcuts={onKeyMove ? 'Alt+ArrowUp Alt+ArrowDown Delete' : 'Delete'}
          className="min-w-0 flex-1 rounded-chip text-left outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <span className="relative inline-block max-w-full">
            <span
              className={cn(
                'block text-body break-words transition-colors duration-300',
                done ? 'text-soft' : 'text-ink',
              )}
            >
              {task.title}
            </span>
            <m.span
              aria-hidden="true"
              className="absolute top-[0.72em] left-0 h-[1.5px] w-full origin-left rounded bg-soft"
              initial={false}
              animate={{ scaleX: done ? 1 : 0 }}
              transition={{ duration: 0.32, ease: [0.2, 0.7, 0.2, 1] }}
            />
          </span>
          <Meta>
            {due && due === groupDate ? (
              time && (
                <Chip>
                  <Clock />
                  {time}
                </Chip>
              )
            ) : due ? (
              <Chip className={overdue ? 'text-danger' : due === today ? 'text-accent-ink' : ''}>
                <CalendarDays />
                {dueLabel(due, today)}
                {time && ` ${time}`}
              </Chip>
            ) : null}
            {task.repeat && (
              <Chip>
                <RepeatIcon />
                <span className="sr-only">{REPEAT_LABEL[task.repeat]}</span>
              </Chip>
            )}
            {steps && steps.total > 0 && (
              <Chip>
                <ListChecks />
                {steps.done}/{steps.total}
              </Chip>
            )}
            {list && (
              <Chip>
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ background: list.color }}
                />
                {list.name}
              </Chip>
            )}
            {task.priority !== 'none' && (
              <Chip className={PRIORITY_TEXT[task.priority]}>
                <Flag />
                <span className="sr-only">{PRIORITY_LABEL[task.priority]} priority</span>
              </Chip>
            )}
          </Meta>
        </button>
      </m.div>
    </div>
  );
}

function Meta({ children }: { children: ReactNode }) {
  const items = (Array.isArray(children) ? children : [children]).filter(Boolean);
  if (items.length === 0) return null;
  return <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">{children}</span>;
}

function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-meta text-soft [&_svg]:size-3.5 [&_svg]:shrink-0',
        className,
      )}
    >
      {children}
    </span>
  );
}
