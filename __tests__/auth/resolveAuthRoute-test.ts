import { describe, expect, it } from 'vitest';

import {
  redirectFor,
  resolveAuthRoute,
  type AuthRouteInput,
} from '@/features/auth/resolveAuthRoute';

const onboarded = { onboardedAt: '2026-11-25T10:00:00Z' };

function route(overrides: Partial<AuthRouteInput>) {
  return resolveAuthRoute({ session: 'signedIn', profile: onboarded, ...overrides });
}

describe('resolveAuthRoute', () => {
  it('waits while the stored session is being restored', () => {
    expect(route({ session: 'loading', profile: undefined })).toBe('loading');
  });

  it('sends signed-out users to sign-in, whatever else is known', () => {
    expect(route({ session: 'signedOut' })).toBe('sign-in');
    expect(route({ session: 'signedOut', profile: undefined })).toBe('sign-in');
  });

  it('waits for the profile after sign-in', () => {
    expect(route({ profile: undefined })).toBe('loading');
  });

  it('shows an error when the profile could not be loaded and nothing is cached', () => {
    expect(route({ profile: null })).toBe('error');
  });

  it('asks for a profile until onboarding is completed', () => {
    expect(route({ profile: { onboardedAt: null } })).toBe('profile');
  });

  it('lands on home when everything is done', () => {
    expect(route({})).toBe('home');
  });
});

describe('redirectFor', () => {
  it('does nothing while loading or on error', () => {
    expect(redirectFor('loading', '/settings')).toBeNull();
    expect(redirectFor('error', '/')).toBeNull();
  });

  it('never interrupts the OAuth callback page', () => {
    expect(redirectFor('sign-in', '/auth/callback')).toBeNull();
    expect(redirectFor('home', '/auth/callback')).toBeNull();
  });

  it('pins signed-out users and new users to their page', () => {
    expect(redirectFor('sign-in', '/')).toBe('/sign-in');
    expect(redirectFor('sign-in', '/sign-in')).toBeNull();
    expect(redirectFor('profile', '/settings')).toBe('/welcome');
    expect(redirectFor('profile', '/welcome')).toBeNull();
  });

  it('lets onboarded users go anywhere in the app but sends them home from auth pages', () => {
    expect(redirectFor('home', '/settings')).toBeNull();
    expect(redirectFor('home', '/')).toBeNull();
    expect(redirectFor('home', '/sign-in')).toBe('/');
    expect(redirectFor('home', '/welcome')).toBe('/');
  });
});
