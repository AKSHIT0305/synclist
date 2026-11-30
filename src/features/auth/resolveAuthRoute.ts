/** Where the app should be, given the auth/onboarding state. Pure and unit-tested. */
export type AuthRoute = 'loading' | 'error' | 'sign-in' | 'profile' | 'home';

export type AuthRouteInput = {
  session: 'loading' | 'signedOut' | 'signedIn';
  /** Undefined while the profile has not loaded yet. Null if loading it failed with nothing cached. */
  profile: { onboardedAt: string | null } | null | undefined;
};

export function resolveAuthRoute({ session, profile }: AuthRouteInput): AuthRoute {
  if (session === 'loading') return 'loading';
  if (session === 'signedOut') return 'sign-in';
  if (profile === undefined) return 'loading';
  if (profile === null) return 'error';
  if (!profile.onboardedAt) return 'profile';
  return 'home';
}

/** The URL path each route lives at. */
export const ROUTE_PATHS: Record<'sign-in' | 'profile' | 'home', string> = {
  'sign-in': '/sign-in',
  profile: '/welcome',
  home: '/',
};

/**
 * Pure: where to redirect, if anywhere. Home-level routes (`/`, `/settings`, ...) are all
 * allowed once onboarded; the auth callback page handles itself.
 */
export function redirectFor(route: AuthRoute, pathname: string): string | null {
  if (route === 'loading' || route === 'error') return null;
  if (pathname === '/auth/callback') return null;
  const target = ROUTE_PATHS[route];
  if (route === 'home') {
    return pathname === ROUTE_PATHS['sign-in'] || pathname === ROUTE_PATHS.profile ? target : null;
  }
  return pathname === target ? null : target;
}
