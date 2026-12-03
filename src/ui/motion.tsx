import { LazyMotion, MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';

import { spring } from './motionTokens';

// The full feature set (layout animations, drag) loads after first paint.
const loadFeatures = () => import('./motionFeatures').then((m) => m.default);

/**
 * Wraps the app: lazy-loads Motion's features and honours the OS "reduce motion" setting
 * (transforms are dropped, fades are kept).
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures}>
      <MotionConfig reducedMotion="user" transition={spring.gentle}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
