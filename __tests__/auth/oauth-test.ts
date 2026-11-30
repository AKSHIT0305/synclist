import { describe, expect, it } from 'vitest';

import { DESKTOP_REDIRECT_URL, parseAuthCallback, redirectUrlFor } from '@/features/auth/oauth';

describe('redirectUrlFor', () => {
  it('returns the web callback on the current origin', () => {
    expect(redirectUrlFor('web', 'http://localhost:5173')).toBe(
      'http://localhost:5173/auth/callback',
    );
  });

  it('returns the deep link on desktop, whatever the origin', () => {
    expect(redirectUrlFor('desktop', 'http://tauri.localhost')).toBe('synclist://auth/callback');
    expect(DESKTOP_REDIRECT_URL).toBe('synclist://auth/callback');
  });
});

describe('parseAuthCallback', () => {
  it('reads the code from the web callback', () => {
    expect(parseAuthCallback('https://synclist.app/auth/callback?code=abc123-XYZ_9')).toEqual({
      kind: 'code',
      code: 'abc123-XYZ_9',
    });
  });

  it('reads the code from the desktop deep link', () => {
    expect(parseAuthCallback('synclist://auth/callback?code=abc123-XYZ_9')).toEqual({
      kind: 'code',
      code: 'abc123-XYZ_9',
    });
    expect(parseAuthCallback('synclist://auth/callback/?code=abc123-XYZ_9').kind).toBe('code');
  });

  it('surfaces the provider error from the query or the fragment', () => {
    expect(
      parseAuthCallback(
        'synclist://auth/callback?error=access_denied&error_description=User+cancelled',
      ),
    ).toEqual({ kind: 'error', message: 'User cancelled' });
    expect(
      parseAuthCallback(
        'http://localhost:5173/auth/callback#error=server_error&error_description=Oops',
      ),
    ).toEqual({ kind: 'error', message: 'Oops' });
  });

  it('treats a callback without a code as a failed sign-in', () => {
    expect(parseAuthCallback('synclist://auth/callback').kind).toBe('error');
    expect(parseAuthCallback('synclist://auth/callback?code=<script>').kind).toBe('error');
  });

  it('ignores anything that is not our callback', () => {
    expect(parseAuthCallback('synclist://list/123')).toEqual({ kind: 'ignore' });
    expect(parseAuthCallback('https://evil.example/steal?code=abc12345')).toEqual({
      kind: 'ignore',
    });
    expect(parseAuthCallback('not a url')).toEqual({ kind: 'ignore' });
  });
});
