import { isTauri } from '@tauri-apps/api/core';

import type { Platform } from '@/features/auth/oauth';

/** 'desktop' inside the Tauri app, 'web' in a normal browser. */
export function currentPlatform(): Platform {
  return isTauri() ? 'desktop' : 'web';
}
