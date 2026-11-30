/**
 * Pure helpers for the Google OAuth (PKCE) round trip.
 *
 * - Web: Supabase redirects the browser back to `<origin>/auth/callback?code=...`.
 * - Desktop (Tauri): the system browser opens `synclist://auth/callback?code=...`, which the
 *   deep-link plugin hands to the running app.
 */

export const DESKTOP_SCHEME = 'synclist';
export const DESKTOP_REDIRECT_URL = `${DESKTOP_SCHEME}://auth/callback`;

export type Platform = 'web' | 'desktop';

export function redirectUrlFor(platform: Platform, origin: string): string {
  return platform === 'desktop' ? DESKTOP_REDIRECT_URL : `${origin}/auth/callback`;
}

export type AuthCallback =
  { kind: 'code'; code: string } | { kind: 'error'; message: string } | { kind: 'ignore' };

/**
 * Reads an OAuth callback URL. Anything that isn't our callback path is ignored, because on
 * Windows any program can launch the app with an arbitrary `synclist://` argument.
 */
export function parseAuthCallback(rawUrl: string): AuthCallback {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { kind: 'ignore' };
  }

  // `synclist://auth/callback` parses with host "auth" and path "/callback".
  const isDesktop = url.protocol === `${DESKTOP_SCHEME}:`;
  const path = isDesktop ? `/${url.host}${url.pathname}` : url.pathname;
  if (path.replace(/\/+$/, '') !== '/auth/callback') return { kind: 'ignore' };

  const params = new URLSearchParams(url.search);
  // Supabase may report errors in the fragment instead of the query string.
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  const error = params.get('error_description') ?? hash.get('error_description');
  if (error) return { kind: 'error', message: error.replace(/\+/g, ' ') };

  const code = params.get('code');
  if (code && /^[\w-]{8,}$/.test(code)) return { kind: 'code', code };
  return { kind: 'error', message: 'Sign-in did not complete. Please try again.' };
}
