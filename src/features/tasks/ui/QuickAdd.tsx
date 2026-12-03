import { CalendarDays, Clock, Flag, Hash, Plus, Repeat as RepeatIcon } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useState, type ReactNode } from 'react';

import { useDb } from '@/db/context';
import type { LocalList } from '@/db/schema';
import { cn } from '@/lib/utils';
import { spring } from '@/ui/motionTokens';
import { useCopy } from '@/ui/skins';
import { showToast } from '@/ui/toast';

import { dueLabel, makeDue, type IsoDate } from '../dates';
import { parseQuickAdd } from '../quickAdd';
import { quickAddTarget, showsTask, type Screen } from '../screens';
import { PRIORITY_ICON, PRIORITY_LABEL, REPEAT_LABEL } from './labels';
import { QUICK_ADD_ID } from './uiStore';

export type QuickAddProps = {
  screen: Screen;
  lists: readonly LocalList[];
  inboxId: string;
  today: IsoDate;
};

/** The add bar. Natural language ("pay rent 1 dec monthly !1 #home") with live preview chips. */
export function QuickAdd({ screen, lists, inboxId, today }: QuickAddProps) {
  const { repo } = useDb();
  const copy = useCopy();
  const [text, setText] = useState('');

  // Parsed on every render (cheap), so relative words re-resolve after midnight.
  const parsed = parseQuickAdd(text, { now: new Date(), lists });
  const target = quickAddTarget(screen, parsed, inboxId, today);
  const targetList = lists.find((l) => l.id === target.listId);

  // Preview chips appear once something is typed.
  const chips: { key: string; icon: ReactNode; label: string; tone?: string }[] = [];
  if (target.date && text.trim())
    chips.push({ key: 'date', icon: <CalendarDays />, label: dueLabel(target.date, today) });
  if (parsed.time) chips.push({ key: 'time', icon: <Clock />, label: parsed.time });
  if (parsed.repeat && target.date)
    chips.push({ key: 'repeat', icon: <RepeatIcon />, label: REPEAT_LABEL[parsed.repeat] });
  if (parsed.priority !== 'none')
    chips.push({
      key: 'priority',
      icon: <Flag />,
      label: PRIORITY_LABEL[parsed.priority],
      tone: PRIORITY_ICON[parsed.priority],
    });
  if (parsed.listId && targetList)
    chips.push({ key: 'list', icon: <Hash />, label: targetList.name });

  async function submit() {
    if (!parsed.title) return;
    const due = makeDue(target.date, parsed.time);
    await repo.addTask({
      list_id: target.listId,
      title: parsed.title,
      ...due,
      repeat: target.date ? parsed.repeat : null,
      priority: parsed.priority,
    });
    setText('');
    if (!showsTask(screen, { list_id: target.listId }, target.date, inboxId, today)) {
      const when = target.date ? ` · ${dueLabel(target.date, today)}` : '';
      showToast({ message: `Added to ${targetList?.name ?? 'Inbox'}${when}` });
    }
  }

  return (
    <div className="rounded-card border border-line bg-panel shadow-1 transition-shadow focus-within:border-accent/60 focus-within:shadow-2">
      <form
        className="flex items-center gap-3 px-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Plus aria-hidden="true" className="size-5 shrink-0 text-accent" strokeWidth={2.5} />
        <input
          id={QUICK_ADD_ID}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setText('')}
          placeholder={copy.addPlaceholder}
          aria-label="Add a task"
          maxLength={500}
          className="h-13 min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-soft"
        />
        <AnimatePresence>
          {parsed.title && (
            <m.button
              type="submit"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={spring.snappy}
              className="rounded-full bg-accent px-3 py-1 text-meta font-semibold text-on-accent"
            >
              Add
            </m.button>
          )}
        </AnimatePresence>
      </form>
      <AnimatePresence initial={false}>
        {chips.length > 0 && (
          <m.ul
            aria-label="Understood"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="flex flex-wrap gap-1.5 overflow-hidden px-4"
          >
            <AnimatePresence initial={false} mode="popLayout">
              {chips.map((c) => (
                <m.li
                  key={c.key}
                  layout
                  initial={{ opacity: 0, y: 6, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={spring.snappy}
                  className={cn(
                    'mb-3 inline-flex items-center gap-1 rounded-full bg-panel-2 px-2.5 py-1 text-meta font-medium text-ink [&_svg]:size-3.5',
                    c.tone,
                  )}
                >
                  {c.icon}
                  {c.label}
                </m.li>
              ))}
            </AnimatePresence>
          </m.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
