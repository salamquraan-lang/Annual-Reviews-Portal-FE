import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { FullPageSpinner } from '../components/FullPageSpinner';

export const CHANGE_PASSWORD_PATH = '/change-password';

// Where to go after logging in: only a path inside this app, never another site.
export function safeRedirect(from: unknown): string {
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, user, logoutReason } = useAuth();
  const location = useLocation();
  const here = location.pathname + location.search + location.hash;
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'anonymous') {
    // Remember the page only when the app sent the user away (not logged in yet, or the session ended),
    // not when they logged out themselves: someone else may log in next.
    const state = logoutReason
      ? { loggedOutEverywhere: logoutReason === 'all-devices' }
      : { from: here };
    return <Navigate to="/login" replace state={state} />;
  }
  // With a temporary password the server refuses everything else, so ask for a new one first.
  if (user?.mustChangePassword && location.pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate to={CHANGE_PASSWORD_PATH} replace state={{ from: here }} />;
  }
  return <>{children}</>;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'authenticated') {
    // After logging in, go back to the page that sent the user to the login page.
    const from = (location.state as { from?: unknown } | null)?.from;
    return <Navigate to={safeRedirect(from)} replace />;
  }
  return <>{children}</>;
}
