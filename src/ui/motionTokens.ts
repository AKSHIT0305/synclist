import type { Transition } from 'motion/react';

/** Motion tokens, matching the CSS ones in tokens.css. */
export const spring = {
  snappy: { type: 'spring', stiffness: 500, damping: 32 },
  gentle: { type: 'spring', stiffness: 220, damping: 26 },
} as const satisfies Record<string, Transition>;

export const duration = { fast: 0.12, base: 0.2, slow: 0.32, settle: 0.48 } as const;
export const easeOut = [0.2, 0.7, 0.2, 1] as const;

/** True when the person asked the OS for less motion. For effects Motion doesn't control. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
