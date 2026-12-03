import { studioCopy } from './studio/copy';
import type { SkinCopy } from './types';

export type { SkinCopy } from './types';

/** The active skin's words. Only Studio exists in Phase 2. */
export function useCopy(): SkinCopy {
  return studioCopy;
}
