import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';

import { AuthCallbackPage } from '@/features/auth/AuthCallbackPage';
import { redirectFor } from '@/features/auth/resolveAuthRoute';
import { SignInPage } from '@/features/auth/SignInPage';
import { useAuthBootstrap } from '@/features/auth/useAuthBootstrap';
import { useAuthRoute } from '@/features/auth/useAuthRoute';
import { useDeepLinkAuth } from '@/features/auth/useDeepLinkAuth';
import { ProfileSetupPage } from '@/features/profile/ProfileSetupPage';
import { useMyProfile } from '@/features/profile/useMyProfile';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { ProfileErrorPage } from '@/features/system/ErrorPages';
import { homeRoutes } from '@/features/tasks/ui/routes';
import type { Env } from '@/lib/env';
import { queryClient } from '@/lib/queryClient';
import { LoadingScreen } from '@/ui/CenteredPage';
import { MotionProvider } from '@/ui/motion';
import { useSystemThemeSync } from '@/ui/theme';

export function App({ env }: { env: Env }) {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionProvider>
        <BrowserRouter>
          <RootNavigator env={env} />
        </BrowserRouter>
      </MotionProvider>
    </QueryClientProvider>
  );
}

function RootNavigator({ env }: { env: Env }) {
  useAuthBootstrap();
  useDeepLinkAuth();
  useSystemThemeSync();
  const route = useAuthRoute();
  const profileQuery = useMyProfile();
  const { pathname } = useLocation();

  if (pathname === '/auth/callback') return <AuthCallbackPage />;
  if (route === 'loading') return <LoadingScreen />;
  if (route === 'error') return <ProfileErrorPage onRetry={() => void profileQuery.refetch()} />;

  const redirect = redirectFor(route, pathname);
  if (redirect) return <Navigate to={redirect} replace />;

  return (
    <Routes>
      {route === 'sign-in' && (
        <Route path="/sign-in" element={<SignInPage enablePhoneOtp={env.enablePhoneOtp} />} />
      )}
      {route === 'profile' && <Route path="/welcome" element={<ProfileSetupPage />} />}
      {route === 'home' && (
        <>
          {homeRoutes()}
          <Route path="/settings" element={<SettingsPage />} />
        </>
      )}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
