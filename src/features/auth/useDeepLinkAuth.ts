import { useEffect } from 'react';

import { currentPlatform } from '@/lib/platform';

import { useAuthStore } from './authStore';
import { completeSignIn } from './googleSignIn';

/**
 * Desktop only: listens for `synclist://auth/callback?code=...` deep links (delivered to the
 * running app by Tauri's single-instance + deep-link plugins) and finishes sign-in.
 */
export function useDeepLinkAuth(): void {
  const setSignInError = useAuthStore((s) => s.setSignInError);

  useEffect(() => {
    if (currentPlatform() !== 'desktop') return;
    let unlisten: (() => void) | undefined;
    let active = true;

    const handle = async (urls: string[] | null) => {
      for (const url of urls ?? []) {
        const error = await completeSignIn(url);
        if (active && error) setSignInError(error);
      }
    };

    void (async () => {
      const { getCurrent, onOpenUrl } = await import('@tauri-apps/plugin-deep-link');
      await handle(await getCurrent());
      const stop = await onOpenUrl((urls) => void handle(urls));
      if (active) unlisten = stop;
      else stop();
    })();

    return () => {
      active = false;
      unlisten?.();
    };
  }, [setSignInError]);
}
