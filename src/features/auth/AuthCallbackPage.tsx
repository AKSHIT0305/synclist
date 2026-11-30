import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';

import { LoadingScreen } from '@/ui/CenteredPage';

import { useAuthStore } from './authStore';
import { completeSignIn } from './googleSignIn';

/** Web only: Supabase redirects here with `?code=...` after Google sign-in. */
export function AuthCallbackPage() {
  const navigate = useNavigate();
  const setSignInError = useAuthStore((s) => s.setSignInError);
  const started = useRef(false);

  useEffect(() => {
    // The PKCE code can only be exchanged once; StrictMode runs effects twice in dev.
    if (started.current) return;
    started.current = true;
    void completeSignIn(window.location.href).then((error) => {
      if (error) {
        setSignInError(error);
        navigate('/sign-in', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    });
  }, [navigate, setSignInError]);

  return <LoadingScreen />;
}
