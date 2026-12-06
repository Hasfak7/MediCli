'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  AUTH_CHANNEL_NAME,
  AUTH_LOGOUT_DOM_EVENT,
  JWT_STORAGE_KEY,
  LOGOUT_EVENT_KEY,
  SESSION_STARTED_KEY,
  USER_STORAGE_KEY,
  broadcastLogout,
  clearAllAuthStorage,
  clearTabAuthStorage,
  isProtectedRoute,
  isTabSessionInvalidated,
} from '@/lib/authSession';

export interface UserSession {
  id: number;
  userId?: number;
  email: string;
  role: 'CUSTOMER' | 'DOCTOR' | 'MANAGER' | 'ADMIN';
  name?: string;
  mustChangePassword?: boolean;
}

interface AuthContextType {
  user: UserSession | null;
  token: string | null;
  loading: boolean;
  login: (userData: any, token: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  loading: true,
  login: () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const userRef = useRef<UserSession | null>(null);
  const pathnameRef = useRef<string | null>(pathname);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const handleForcedLogout = useCallback(
    (shouldRedirect = true) => {
      const hadSession = Boolean(
        userRef.current ||
          sessionStorage.getItem(JWT_STORAGE_KEY) ||
          isProtectedRoute(pathnameRef.current)
      );
      clearTabAuthStorage();
      userRef.current = null;
      setUser(null);
      setToken(null);

      if (
        shouldRedirect &&
        hadSession &&
        pathnameRef.current !== '/login' &&
        pathnameRef.current !== '/register'
      ) {
        router.replace('/login');
      }
    },
    [router]
  );

  const syncFromStorage = useCallback(() => {
    if (isTabSessionInvalidated()) {
      handleForcedLogout(true);
      return false;
    }

    let savedToken = sessionStorage.getItem(JWT_STORAGE_KEY);
    let savedUser = sessionStorage.getItem(USER_STORAGE_KEY);

    if (!savedToken || !savedUser) {
      const logoutAt = Number(localStorage.getItem(LOGOUT_EVENT_KEY) || '0');
      savedToken = localStorage.getItem(JWT_STORAGE_KEY);
      savedUser = localStorage.getItem(USER_STORAGE_KEY);

      if (savedToken && savedUser) {
        const startedAt = String(Math.max(Date.now(), logoutAt + 1));
        sessionStorage.setItem(JWT_STORAGE_KEY, savedToken);
        sessionStorage.setItem(USER_STORAGE_KEY, savedUser);
        sessionStorage.setItem(SESSION_STARTED_KEY, startedAt);
      }
    }

    if (savedToken && savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser) as UserSession;
        userRef.current = parsedUser;
        setToken(savedToken);
        setUser(parsedUser);
        return true;
      } catch {
        clearAllAuthStorage(false);
        userRef.current = null;
        setToken(null);
        setUser(null);
        return false;
      }
    }

    if (userRef.current) {
      handleForcedLogout(true);
    }
    return false;
  }, [handleForcedLogout]);

  // Initial hydration + cross-tab listeners (BroadcastChannel, storage event, focus, visibilitychange, API 401)
  useEffect(() => {
    syncFromStorage();
    setLoading(false);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
        channel.onmessage = (event) => {
          if (event.data?.type === 'LOGOUT') {
            handleForcedLogout(true);
          }
        };
      } catch {}
    }

    const handleStorageChange = (event: StorageEvent) => {
      if (
        event.key === LOGOUT_EVENT_KEY ||
        (event.key === JWT_STORAGE_KEY && !event.newValue) ||
        event.key === null
      ) {
        handleForcedLogout(true);
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      if (isTabSessionInvalidated()) {
        handleForcedLogout(true);
      } else if (isProtectedRoute(pathnameRef.current) && !sessionStorage.getItem(JWT_STORAGE_KEY)) {
        handleForcedLogout(true);
      }
    };

    const handleDomLogout = () => {
      handleForcedLogout(true);
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener(AUTH_LOGOUT_DOM_EVENT, handleDomLogout);

    return () => {
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener(AUTH_LOGOUT_DOM_EVENT, handleDomLogout);
    };
  }, [handleForcedLogout, syncFromStorage]);

  // Route guard on every navigation / route change
  useEffect(() => {
    if (loading) return;

    if (isTabSessionInvalidated()) {
      handleForcedLogout(true);
      return;
    }

    if (isProtectedRoute(pathname)) {
      const activeToken = sessionStorage.getItem(JWT_STORAGE_KEY);
      if (!user || !activeToken) {
        handleForcedLogout(true);
      }
    }
  }, [loading, pathname, user, handleForcedLogout]);

  const login = (data: any, jwt: string) => {
    const prevLogoutAt = Number(localStorage.getItem(LOGOUT_EVENT_KEY) || '0');
    const startedAt = String(Math.max(Date.now(), prevLogoutAt + 1));

    const sessionUser: UserSession = {
      id: data.userId || data.id,
      userId: data.userId || data.id,
      email: data.email,
      role: data.role,
      name: data.name,
      mustChangePassword: data.mustChangePassword,
    };

    userRef.current = sessionUser;
    setUser(sessionUser);
    setToken(jwt);
    sessionStorage.setItem(JWT_STORAGE_KEY, jwt);
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(sessionUser));
    sessionStorage.setItem(SESSION_STARTED_KEY, startedAt);
    localStorage.setItem(JWT_STORAGE_KEY, jwt);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(sessionUser));
  };

  const logout = async () => {
    const logoutAt = clearAllAuthStorage(true);
    broadcastLogout(logoutAt);
    userRef.current = null;
    setUser(null);
    setToken(null);

    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}

    router.replace('/login');
  };

  const protectedRouteBlocked = isProtectedRoute(pathname) && (loading || !user || !token);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {protectedRouteBlocked ? (
        <div className="py-20 text-center text-sm text-slate-400">
          {loading ? 'Verifying session...' : 'Session ended. Redirecting to login...'}
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
