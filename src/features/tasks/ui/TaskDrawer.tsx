import {
  CalendarDays,
  Clock,
  Flag,
  Hash,
  Plus,
  Repeat as RepeatIcon,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { useDb } from '@/db/context';
import { useLists, useNote, useSteps, useTask } from '@/db/hooks';
import { NOTE_MAX_CHARS } from '@/db/notes';
import type { LocalStep, LocalTask } from '@/db/schema';
import { cn } from '@/lib/utils';
import { Checkbox } from '@/ui/Checkbox';
import { spring } from '@/ui/motionTokens';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/ui/primitives/sheet';

import { dueDateOf, dueTimeOf, makeDue, type IsoDate } from '../dates';
import { REPEATS, type Priority, type Repeat } from '../model';
import { PRIORITY_ICON, PRIORITY_LABEL, REPEAT_LABEL } from './labels';
import { useTaskActions } from './useTaskActions';

const MAX_STEPS = 100;
const PRIORITIES: readonly Priority[] = ['none', 'low', 'medium', 'high'];

export function TaskDrawer({
  taskId,
  today,
  onClose,
}: {
  taskId: string | null;
  today: IsoDate;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!taskId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent aria-describedby={undefined}>
        {taskId && <TaskDetail id={taskId} today={today} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function TaskDetail({ id, today, onClose }: { id: string; today: IsoDate; onClose: () => void }) {
  const { repo } = useDb();
  const task = useTask(id);
  const lists = useLists();
  const actions = useTaskActions();

  if (task === undefined || lists === undefined) return <SheetTitle>Loading task</SheetTitle>;
  if (!task || task.deleted_at) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <SheetTitle className="not-sr-only text-title font-semibold">Task not found</SheetTitle>
        <SheetDescription className="not-sr-only text-soft">
          It may have been deleted.
        </SheetDescription>
        <SheetClose className="rounded-full bg-panel-2 px-4 py-2 text-sm font-medium">
          Close
        </SheetClose>
      </div>
    );
  }

  const due = dueDateOf(task);
  const time = dueTimeOf(task);

  return (
    <>
      <header className="flex items-start gap-3 border-b border-line p-5 pb-4">
        <Checkbox
          checked={task.is_done}
          onToggle={() => void actions.toggleDone(task, today)}
          priority={task.priority}
          label={task.is_done ? 'Mark as not done' : 'Complete task'}
          className="mt-1"
        />
        <SheetTitle className="sr-only">{task.title}</SheetTitle>
        <TitleField key={`${task.id}:${task.title}`} task={task} />
        <SheetClose
          aria-label="Close"
          className="-mt-1 -mr-1 grid size-8 place-items-center rounded-full text-soft hover:bg-panel-2 hover:text-ink"
        >
          <X className="size-4.5" />
        </SheetClose>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-sm">
          <Field icon={<Hash />} label="List">
            <select
              value={task.list_id}
              onChange={(e) => void repo.moveTask(task.id, e.target.value)}
              className={inputClass}
            >
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field icon={<CalendarDays />} label="Date">
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={due ?? ''}
                onChange={(e) =>
                  void repo.updateTask(task.id, makeDue(e.target.value || null, time))
                }
                className={inputClass}
              />
              {due && (
                <button
                  type="button"
                  aria-label="Clear date"
                  onClick={() => void repo.updateTask(task.id, makeDue(null))}
                  className="grid size-7 place-items-center rounded-full text-soft hover:bg-panel-2 hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </Field>
          <Field icon={<Clock />} label="Time">
            <input
              type="time"
              value={time ?? ''}
              disabled={!due}
              onChange={(e) => void repo.updateTask(task.id, makeDue(due, e.target.value || null))}
              className={inputClass}
            />
          </Field>
          <Field icon={<RepeatIcon />} label="Repeat">
            <select
              value={task.repeat ?? ''}
              disabled={!due}
              title={due ? undefined : 'Set a date to repeat'}
              onChange={(e) =>
                void repo.updateTask(task.id, { repeat: (e.target.value || null) as Repeat | null })
              }
              className={inputClass}
            >
              <option value="">Never</option>
              {REPEATS.map((r) => (
                <option key={r} value={r}>
                  {REPEAT_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
          <Field icon={<Flag />} label="Priority">
            <div role="radiogroup" aria-label="Priority" className="flex gap-1">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={task.priority === p}
                  onClick={() => void repo.updateTask(task.id, { priority: p })}
                  className={cn(
                    'relative rounded-full px-2.5 py-1 text-meta font-medium transition-colors',
                    task.priority === p ? 'text-ink' : 'text-soft hover:text-ink',
                  )}
                >
                  {task.priority === p && (
                    <m.span
                      layoutId="priority-pill"
                      transition={spring.snappy}
                      className="absolute inset-0 rounded-full bg-panel-2"
                    />
                  )}
                  <span className={cn('relative inline-flex items-center gap-1', PRIORITY_ICON[p])}>
                    {p !== 'none' && <Flag className="size-3" aria-hidden="true" />}
                    {p === 'none' ? 'None' : PRIORITY_LABEL[p]}
                  </span>
                </button>
              ))}
            </div>
          </Field>
        </dl>

        <Steps task={task} />
        <Notes taskId={task.id} />
      </div>

      <footer className="flex items-center justify-between border-t border-line px-5 py-3 text-meta text-soft">
        <span>
          Created{' '}
          {new Date(task.created_at).toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'short',
          })}
        </span>
        <button
          type="button"
          onClick={() => {
            onClose();
            void actions.remove(task);
          }}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-danger hover:bg-danger/10"
        >
          <Trash2 className="size-3.5" /> Delete
        </button>
      </footer>
    </>
  );
}

const inputClass =
  'h-8 rounded-chip border border-transparent bg-panel-2 px-2 text-sm text-ink outline-none hover:border-line focus:border-accent disabled:opacity-50';

function Field({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <>
      <dt className="flex items-center gap-2 text-soft [&_svg]:size-4">
        {icon}
        {label}
      </dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}

function TitleField({ task }: { task: LocalTask }) {
  const { repo } = useDb();
  const [draft, setDraft] = useState(task.title);
  const commit = () => {
    const title = draft.trim();
    if (title && title !== task.title) void repo.updateTask(task.id, { title });
    else setDraft(task.title);
  };
  return (
    <textarea
      aria-label="Title"
      value={draft}
      rows={1}
      maxLength={500}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className={cn(
        'field-sizing-content min-h-8 flex-1 resize-none bg-transparent text-title leading-snug font-semibold tracking-tight outline-none',
        task.is_done && 'text-soft line-through',
      )}
    />
  );
}

function Steps({ task }: { task: LocalTask }) {
  const { repo } = useDb();
  const steps = useSteps(task.id);
  const [draft, setDraft] = useState('');
  if (!steps) return null;
  const done = steps.filter((s) => s.is_done).length;

  return (
    <section aria-label="Steps" className="mt-6">
      <h3 className="mb-1 flex items-center justify-between text-meta font-semibold tracking-wide text-soft uppercase">
        Steps
        {steps.length > 0 && (
          <span className="tabular-nums normal-case">
            {done}/{steps.length}
          </span>
        )}
      </h3>
      {steps.length > 0 && (
        <div className="mb-2 h-1 overflow-hidden rounded-full bg-panel-2">
          <m.div
            className="h-full rounded-full bg-accent"
            initial={false}
            animate={{ width: `${(done / steps.length) * 100}%` }}
            transition={spring.gentle}
          />
        </div>
      )}
      <ul>
        <AnimatePresence initial={false}>
          {steps.map((s) => (
            <m.li
              key={s.id}
              layout="position"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="group flex items-center gap-2.5 py-1"
            >
              <Checkbox
                size="sm"
                checked={s.is_done}
                label={s.is_done ? `Untick “${s.title}”` : `Tick “${s.title}”`}
                onToggle={() => void repo.updateStep(s.id, { is_done: !s.is_done })}
              />
              <StepTitle key={`${s.id}:${s.title}`} step={s} />
              <button
                type="button"
                aria-label={`Delete step “${s.title}”`}
                onClick={() => void repo.deleteStep(s.id)}
                className="grid size-6 place-items-center rounded-full text-soft opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-panel-2 hover:text-ink"
              >
                <X className="size-3.5" />
              </button>
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
      {steps.length < MAX_STEPS && (
        <form
          className="flex items-center gap-2.5 py-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            void repo.addStep(task.id, draft);
            setDraft('');
          }}
        >
          <Plus aria-hidden="true" className="size-[18px] text-soft" />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a step"
            aria-label="Add a step"
            maxLength={200}
            className="h-7 flex-1 bg-transparent text-sm outline-none placeholder:text-soft"
          />
        </form>
      )}
    </section>
  );
}

function StepTitle({ step }: { step: LocalStep }) {
  const { repo } = useDb();
  const [draft, setDraft] = useState(step.title);
  return (
    <input
      aria-label="Step"
      value={draft}
      maxLength={200}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const title = draft.trim();
        if (title && title !== step.title) void repo.updateStep(step.id, { title });
        else setDraft(step.title);
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className={cn(
        'h-7 min-w-0 flex-1 bg-transparent text-sm outline-none',
        step.is_done && 'text-soft line-through',
      )}
    />
  );
}

function Notes({ taskId }: { taskId: string }) {
  const note = useNote(taskId);
  if (note === undefined) return null;
  return <NoteEditor key={taskId} taskId={taskId} initial={note?.text ?? ''} />;
}

const NOTE_SAVE_MS = 500;

function NoteEditor({ taskId, initial }: { taskId: string; initial: string }) {
  const { repo } = useDb();
  const [text, setText] = useState(initial);
  const saved = useRef(initial);
  const latest = useRef(initial);

  useEffect(() => {
    latest.current = text;
    if (text === saved.current) return;
    const timer = setTimeout(() => {
      saved.current = text;
      void repo.setNote(taskId, text);
    }, NOTE_SAVE_MS);
    return () => clearTimeout(timer);
  }, [text, repo, taskId]);

  // Save anything still pending when the drawer closes.
  useEffect(
    () => () => {
      if (latest.current !== saved.current) void repo.setNote(taskId, latest.current);
    },
    [repo, taskId],
  );

  return (
    <section aria-label="Notes" className="mt-6">
      <h3 className="mb-1.5 flex items-center gap-1.5 text-meta font-semibold tracking-wide text-soft uppercase">
        <StickyNote className="size-3.5" aria-hidden="true" /> Notes
      </h3>
      <textarea
        aria-label="Notes"
        value={text}
        maxLength={NOTE_MAX_CHARS}
        onChange={(e) => setText(e.target.value)}
        placeholder="Anything worth remembering"
        className="field-sizing-content min-h-24 w-full resize-none rounded-card bg-panel-2 p-3 text-sm leading-relaxed outline-none placeholder:text-soft focus:ring-2 focus:ring-accent/40"
      />
      {text.length > NOTE_MAX_CHARS * 0.9 && (
        <p className="mt-1 text-right text-meta text-soft">
          {text.length.toLocaleString()} / {NOTE_MAX_CHARS.toLocaleString()}
        </p>
      )}
    </section>
  );
}
