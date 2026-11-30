import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';

import { AuthCallbackPage } from '@/features/auth/AuthCallbackPage';
import { redirectFor } from '@/features/auth/resolveAuthRoute';
import { SignInPage } from '@/features/auth/SignInPage';
import { useAuthBootstrap } from '@/features/auth/useAuthBootstrap';
import { useAuthRoute } from '@/features/auth/useAuthRoute';
import { useDeepLinkAuth } from '@/features/auth/useDeepLinkAuth';
import { ListsHomePage } from '@/features/lists/ListsHomePage';
import { ProfileSetupPage } from '@/features/profile/ProfileSetupPage';
import { useMyProfile } from '@/features/profile/useMyProfile';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { ProfileErrorPage } from '@/features/system/ErrorPages';
import type { Env } from '@/lib/env';
import { queryClient } from '@/lib/queryClient';
import { LoadingScreen } from '@/ui/CenteredPage';

export function App({ env }: { env: Env }) {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RootNavigator env={env} />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

function RootNavigator({ env }: { env: Env }) {
  useAuthBootstrap();
  useDeepLinkAuth();
  const route = useAuthRoute();
  const profileQuery = useMyProfile();
  const { pathname } = useLocation();

  if (pathname === '/auth/callback') return <AuthCallbackPage />;
  if (route === 'loading') return <LoadingScreen />;
  if (route === 'error') return <ProfileErrorPage onRetry={() => void profileQuery.refetch()} />;

  const redirect = redirectFor(route, pathname);
  if (redirect) return <Navigate to={redirect} replace />;

  const profile = profileQuery.data;
  return (
    <Routes>
      {route === 'sign-in' && (
        <Route path="/sign-in" element={<SignInPage enablePhoneOtp={env.enablePhoneOtp} />} />
      )}
      {route === 'profile' && <Route path="/welcome" element={<ProfileSetupPage />} />}
      {route === 'home' && (
        <>
          <Route
            path="/"
            element={
              <ListsHomePage
                lists={[]}
                me={{ name: profile?.display_name ?? '', avatarUrl: profile?.avatar_url ?? null }}
              />
            }
          />
          <Route path="/settings" element={<SettingsPage />} />
        </>
      )}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
