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
    // Check saved state on mount
    const savedToken = localStorage.getItem('medichannel_jwt');
    const savedUser = localStorage.getItem('medichannel_user');

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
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
    localStorage.setItem('medichannel_jwt', jwt);
    localStorage.setItem('medichannel_user', JSON.stringify(sessionUser));
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    setUser(null);
    setToken(null);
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

