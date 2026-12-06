export const JWT_STORAGE_KEY = 'medichannel_jwt';
export const USER_STORAGE_KEY = 'medichannel_user';
export const LOGOUT_EVENT_KEY = 'medichannel_logout_at';
export const SESSION_STARTED_KEY = 'medichannel_session_started_at';
export const AUTH_CHANNEL_NAME = 'medichannel_auth';
export const AUTH_LOGOUT_DOM_EVENT = 'medichannel:logout';

export const PROTECTED_ROUTE_PREFIXES = ['/patient', '/doctor', '/manager', '/admin'];

export function isProtectedRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return PROTECTED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isPublicApiRequest(endpoint: string, method = 'GET'): boolean {
  const path = endpoint.split('?')[0];
  if (
    path === '/api/health' ||
    path === '/api/auth/login' ||
    path === '/api/auth/register'
  ) {
    return true;
  }

  if (method.toUpperCase() === 'GET') {
    if (
      path.startsWith('/api/doctors') ||
      path.startsWith('/api/specialisations') ||
      path.startsWith('/api/sessions') ||
      path.startsWith('/api/notices') ||
      (path.startsWith('/api/feedback') && path !== '/api/feedback/all')
    ) {
      return true;
    }
  }

  return false;
}

export function clearTabAuthStorage(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(JWT_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
  sessionStorage.removeItem(SESSION_STARTED_KEY);
}

export function clearAllAuthStorage(markLogout = false): string | null {
  if (typeof window === 'undefined') return null;
  const prevStarted = Number(sessionStorage.getItem(SESSION_STARTED_KEY) || '0');
  clearTabAuthStorage();
  localStorage.removeItem(JWT_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);

  if (markLogout) {
    const logoutAt = String(Math.max(Date.now(), prevStarted + 1));
    localStorage.setItem(LOGOUT_EVENT_KEY, logoutAt);
    return logoutAt;
  }
  return null;
}

export function isTabSessionInvalidated(): boolean {
  if (typeof window === 'undefined') return false;
  const logoutAt = Number(localStorage.getItem(LOGOUT_EVENT_KEY) || '0');
  const sessionStartedAt = Number(sessionStorage.getItem(SESSION_STARTED_KEY) || '0');

  if (logoutAt > 0 && sessionStartedAt > 0 && logoutAt >= sessionStartedAt) {
    return true;
  }

  // If this tab still holds a token in sessionStorage, verify it wasn't invalidated after logout
  const hasSessionToken = Boolean(sessionStorage.getItem(JWT_STORAGE_KEY));
  if (hasSessionToken && logoutAt > 0 && !sessionStartedAt) {
    return true;
  }

  return false;
}

export function getValidTabToken(): string | null {
  if (typeof window === 'undefined') return null;
  if (isTabSessionInvalidated()) {
    clearTabAuthStorage();
    return null;
  }
  return sessionStorage.getItem(JWT_STORAGE_KEY) || localStorage.getItem(JWT_STORAGE_KEY);
}

export function broadcastLogout(logoutAt?: string | null): void {
  if (typeof window === 'undefined') return;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channel.postMessage({ type: 'LOGOUT', at: logoutAt || String(Date.now()) });
      channel.close();
    } catch {}
  }
}

export function notifyCurrentTabLogout(): void {
  if (typeof window === 'undefined') return;
  clearTabAuthStorage();
  window.dispatchEvent(new CustomEvent(AUTH_LOGOUT_DOM_EVENT));
}
