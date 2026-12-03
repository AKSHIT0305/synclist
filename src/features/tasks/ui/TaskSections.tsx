import { ChevronRight, GripVertical } from 'lucide-react';
import { AnimatePresence, m, Reorder, useDragControls } from 'motion/react';
import { useState } from 'react';

import { useDb } from '@/db/context';
import type { StepCount } from '@/db/hooks';
import type { LocalList, LocalTask } from '@/db/schema';
import { cn } from '@/lib/utils';
import { spring } from '@/ui/motionTokens';
import { useCopy, type SkinCopy } from '@/ui/skins';

import { dueLabel, type IsoDate } from '../dates';
import { keyForMove } from '../ordering';
import type { Heading, Section } from '../screens';
import { TaskRow } from './TaskRow';

export type TaskSectionsProps = {
  sections: Section<LocalTask>[];
  lists: readonly LocalList[];
  today: IsoDate;
  stepCounts: Map<string, StepCount> | undefined;
  /** Show each task's list (views that mix lists). */
  showList: boolean;
  onOpen: (id: string) => void;
};

const rowMotion = {
  initial: { opacity: 0, y: -6 },
  animate: { opacity: 1, y: 0, height: 'auto' },
  exit: { opacity: 0, height: 0, transition: { duration: 0.22 } },
} as const;

export function TaskSections(props: TaskSectionsProps) {
  return (
    <div className="flex flex-col gap-6">
      {props.sections.map((s) => (
        <SectionBlock key={s.key} section={s} {...props} />
      ))}
    </div>
  );
}

function SectionBlock({ section, ...props }: TaskSectionsProps & { section: Section<LocalTask> }) {
  const copy = useCopy();
  const [open, setOpen] = useState(!section.collapsed);
  const label = section.heading && headingLabel(section.heading, copy, props.lists, props.today);
  const tone = section.heading?.kind === 'overdue' ? 'text-danger' : 'text-soft';
  // Rows under a dated heading don't repeat the date.
  const groupDate =
    section.heading?.kind === 'date'
      ? section.heading.date
      : section.key === 'today' || section.key === 'finished'
        ? props.today
        : null;

  return (
    <section aria-label={label ?? undefined}>
      {label &&
        (section.collapsed ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="mb-1.5 flex items-center gap-1 px-3 text-meta font-semibold tracking-wide text-soft uppercase hover:text-ink"
          >
            <m.span animate={{ rotate: open ? 90 : 0 }} transition={spring.snappy}>
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </m.span>
            {label} · {section.tasks.length}
          </button>
        ) : (
          <h2
            className={cn(
              'mb-1.5 flex items-center gap-2 px-3 text-meta font-semibold tracking-wide uppercase',
              tone,
            )}
          >
            {section.heading?.kind === 'list' && (
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ background: listOf(props.lists, section.heading.listId)?.color }}
              />
            )}
            {label}
          </h2>
        ))}
      <AnimatePresence initial={false}>
        {open &&
          (section.reorderable ? (
            <ReorderableList key="list" tasks={section.tasks} {...props} />
          ) : (
            <m.ul key="list" className="flex flex-col gap-1" exit={{ opacity: 0 }}>
              <AnimatePresence initial={false}>
                {section.tasks.map((t) => (
                  <m.li key={t.id} layout="position" {...rowMotion}>
                    <TaskRow
                      task={t}
                      today={props.today}
                      list={props.showList ? listOf(props.lists, t.list_id) : undefined}
                      steps={props.stepCounts?.get(t.id)}
                      onOpen={props.onOpen}
                      groupDate={groupDate}
                    />
                  </m.li>
                ))}
              </AnimatePresence>
            </m.ul>
          ))}
      </AnimatePresence>
    </section>
  );
}

const sameOrder = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

const sameMembers = (a: readonly string[], b: readonly string[]) => {
  const set = new Set(b);
  return a.length === b.length && a.every((id) => set.has(id));
};

/**
 * A manually ordered list. While dragging, the order lives in local state; on drop only the
 * moved task gets a new position key. The local order is dropped once the database agrees.
 */
function ReorderableList({
  tasks,
  today,
  stepCounts,
  onOpen,
}: Pick<TaskSectionsProps, 'today' | 'stepCounts' | 'onOpen'> & { tasks: LocalTask[] }) {
  const { repo } = useDb();
  const ids = tasks.map((t) => t.id);
  const [drag, setDrag] = useState<{ order: string[]; active: boolean } | null>(null);
  if (drag && !drag.active && (sameOrder(drag.order, ids) || !sameMembers(drag.order, ids))) {
    setDrag(null); // The database caught up (or the list changed underneath): show its order.
  }
  const order = drag?.order ?? ids;
  const byId = new Map(tasks.map((t) => [t.id, t]));

  function move(id: string, to: number) {
    const from = ids.indexOf(id);
    if (from < 0 || to < 0 || to >= ids.length || from === to) return;
    const position = keyForMove(
      tasks.map((t) => t.position),
      from,
      to,
    );
    void repo.updateTask(id, { position });
  }

  return (
    <Reorder.Group
      as="ul"
      axis="y"
      values={order}
      onReorder={(next: string[]) => setDrag({ order: next, active: true })}
      className="flex flex-col gap-1"
    >
      <AnimatePresence initial={false}>
        {order.map((id, index) => {
          const t = byId.get(id);
          if (!t) return null;
          return (
            <ReorderRow
              key={id}
              task={t}
              today={today}
              steps={stepCounts?.get(id)}
              onOpen={onOpen}
              onDrop={() => {
                const final = drag?.order ?? ids;
                setDrag({ order: final, active: false });
                move(id, final.indexOf(id));
              }}
              onKeyMove={(dir) => move(id, index + dir)}
            />
          );
        })}
      </AnimatePresence>
    </Reorder.Group>
  );
}

function ReorderRow({
  task,
  today,
  steps,
  onOpen,
  onDrop,
  onKeyMove,
}: {
  task: LocalTask;
  today: IsoDate;
  steps: StepCount | undefined;
  onOpen: (id: string) => void;
  onDrop: () => void;
  onKeyMove: (dir: -1 | 1) => void;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      as="li"
      value={task.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      {...rowMotion}
      whileDrag={{ scale: 1.02, boxShadow: 'var(--elev-2)', zIndex: 10 }}
      className="relative rounded-card"
    >
      <TaskRow
        task={task}
        today={today}
        steps={steps}
        onOpen={onOpen}
        onKeyMove={onKeyMove}
        handle={
          <span
            aria-hidden="true"
            onPointerDown={(e) => {
              e.preventDefault();
              controls.start(e);
            }}
            className="-ml-1.5 mt-0.5 flex h-6 w-4 cursor-grab touch-none items-center justify-center text-soft opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
          >
            <GripVertical className="size-4" />
          </span>
        }
      />
    </Reorder.Item>
  );
}

const listOf = (lists: readonly LocalList[], id: string) => lists.find((l) => l.id === id);

function headingLabel(
  h: Heading,
  copy: SkinCopy,
  lists: readonly LocalList[],
  today: IsoDate,
): string {
  switch (h.kind) {
    case 'date':
      return dueLabel(h.date, today);
    case 'list':
      return listOf(lists, h.listId)?.name ?? 'List';
    default:
      return copy.headings[h.kind];
  }
}
