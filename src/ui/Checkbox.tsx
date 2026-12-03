import { m } from 'motion/react';
import type { MouseEvent } from 'react';

import type { Priority } from '@/features/tasks/model';
import { cn } from '@/lib/utils';

import { spring } from './motionTokens';

const RING: Record<Priority, string> = {
  none: 'border-soft/60',
  low: 'border-pri-low',
  medium: 'border-pri-med',
  high: 'border-pri-high',
};

export type CheckboxProps = {
  checked: boolean;
  onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
  label: string;
  priority?: Priority;
  size?: 'md' | 'sm';
  className?: string;
};

/** Round task checkbox: the fill pops and the tick draws itself in. */
export function Checkbox({
  checked,
  onToggle,
  label,
  priority = 'none',
  size = 'md',
  className,
}: CheckboxProps) {
  const px = size === 'md' ? 22 : 18;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      style={{ width: px, height: px }}
      className={cn(
        'relative grid shrink-0 place-items-center rounded-full border-[1.75px] transition-colors duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        checked ? 'border-accent' : cn(RING[priority], 'hover:border-accent'),
        className,
      )}
    >
      <m.span
        aria-hidden="true"
        className="absolute inset-[-1px] rounded-full bg-accent"
        initial={false}
        animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
        transition={spring.snappy}
      />
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="relative"
        style={{ width: px * 0.62, height: px * 0.62 }}
      >
        <m.path
          d="M5 12.5l4.2 4.2L19 7"
          fill="none"
          stroke="var(--on-accent)"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ duration: 0.28, delay: checked ? 0.06 : 0, ease: [0.2, 0.7, 0.2, 1] }}
        />
      </svg>
    </button>
  );
}
