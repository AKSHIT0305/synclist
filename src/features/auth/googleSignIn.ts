import { currentPlatform } from '@/lib/platform';
import { getSupabase } from '@/lib/supabase';

import { parseAuthCallback, redirectUrlFor } from './oauth';

/**
 * Starts Google sign-in.
 * - Web: the browser navigates to Google and comes back to /auth/callback.
 * - Desktop: Google opens in the default browser; the app receives the deep link later
 *   (see useDeepLinkAuth). Returns an error message, or null when the flow started.
 */
export async function startGoogleSignIn(): Promise<string | null> {
  const platform = currentPlatform();
  const { data, error } = await getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: redirectUrlFor(platform, window.location.origin),
      skipBrowserRedirect: platform === 'desktop',
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) return error.message;

  if (platform === 'desktop') {
    if (!data.url) return 'Could not start Google sign-in.';
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(data.url);
  }
  return null;
}

/** Finishes sign-in from a callback URL. Returns an error message, or null on success/ignore. */
export async function completeSignIn(callbackUrl: string): Promise<string | null> {
  const parsed = parseAuthCallback(callbackUrl);
  if (parsed.kind === 'ignore') return null;
  if (parsed.kind === 'error') return parsed.message;
  const { error } = await getSupabase().auth.exchangeCodeForSession(parsed.code);
  return error ? error.message : null;
}
