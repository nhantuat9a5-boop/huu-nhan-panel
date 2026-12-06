import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../lib/api';
import { AdminUser } from '../types';

interface AuthContextValue {
  admin: AdminUser | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      const token = getAuthToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await apiRequest<{ success: boolean; admin: AdminUser }>('/api/v1/admin/auth/me');
        setAdmin(res.admin);
      } catch {
        setAuthToken(null);
        setAdmin(null);
      } finally {
        setLoading(false);
      }
    };

    init();

    const onUnauthorized = () => {
      setAdmin(null);
    };
    window.addEventListener('hnp-unauthorized', onUnauthorized);
    return () => window.removeEventListener('hnp-unauthorized', onUnauthorized);
  }, []);

  const login = async (identifier: string, password: string) => {
    const res = await apiRequest<{ success: boolean; token: string; admin: AdminUser }>(
      '/api/v1/admin/auth/login',
      {
        method: 'POST',
        body: { identifier, password },
      }
    );
    setAuthToken(res.token);
    setAdmin(res.admin);
  };

  const logout = () => {
    setAuthToken(null);
    setAdmin(null);
  };

  return (
    <AuthContext.Provider value={{ admin, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
