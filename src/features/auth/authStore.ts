import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

export type SessionStatus = 'loading' | 'signedOut' | 'signedIn';

type AuthState = {
  status: SessionStatus;
  session: Session | null;
  /** Shown on the sign-in screen when an OAuth round trip fails. */
  signInError: string | null;
  setSession: (session: Session | null) => void;
  setSignInError: (message: string | null) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  session: null,
  signInError: null,
  setSession: (session) =>
    set({
      session,
      status: session ? 'signedIn' : 'signedOut',
      ...(session && { signInError: null }),
    }),
  setSignInError: (signInError) => set({ signInError }),
}));

export const selectUserId = (state: AuthState): string | null => state.session?.user.id ?? null;
