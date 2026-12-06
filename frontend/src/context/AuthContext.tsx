'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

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

  useEffect(() => {
    // Prefer tab-scoped sessionStorage so multiple tabs (e.g. Patient & Doctor) do not overwrite each other's JWT
    let savedToken = sessionStorage.getItem('medichannel_jwt');
    let savedUser = sessionStorage.getItem('medichannel_user');

    if (!savedToken || !savedUser) {
      savedToken = localStorage.getItem('medichannel_jwt');
      savedUser = localStorage.getItem('medichannel_user');
      if (savedToken && savedUser) {
        sessionStorage.setItem('medichannel_jwt', savedToken);
        sessionStorage.setItem('medichannel_user', savedUser);
      }
    }

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        sessionStorage.removeItem('medichannel_jwt');
        sessionStorage.removeItem('medichannel_user');
        localStorage.removeItem('medichannel_jwt');
        localStorage.removeItem('medichannel_user');
      }
    }
    setLoading(false);
  }, []);

  const login = (data: any, jwt: string) => {
    const sessionUser: UserSession = {
      id: data.userId || data.id,
      userId: data.userId || data.id,
      email: data.email,
      role: data.role,
      name: data.name,
      mustChangePassword: data.mustChangePassword,
    };
    setUser(sessionUser);
    setToken(jwt);
    sessionStorage.setItem('medichannel_jwt', jwt);
    sessionStorage.setItem('medichannel_user', JSON.stringify(sessionUser));
    localStorage.setItem('medichannel_jwt', jwt);
    localStorage.setItem('medichannel_user', JSON.stringify(sessionUser));
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    setUser(null);
    setToken(null);
    sessionStorage.removeItem('medichannel_jwt');
    sessionStorage.removeItem('medichannel_user');
    localStorage.removeItem('medichannel_jwt');
    localStorage.removeItem('medichannel_user');
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

