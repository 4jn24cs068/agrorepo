import React, { createContext, useContext, useState, useCallback } from 'react';
import type { User } from '../types';
import { translate } from '../translations';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  language: string;
  setLanguage: (lang: string) => void;
  t: (key: string) => string;
  login: (identifier: string, password: string) => Promise<User>;
  sendRegistrationOtp: (mobile: string) => Promise<{ developmentOtp?: string }>;
  register: (payload: Record<string, any>) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  apiFetch: <T = any>(url: string, options?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // JWT token is held strictly in React memory (never persisted in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [language, setLanguageState] = useState<string>('en');

  const apiFetch = useCallback(
    async <T = any>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      const res = await fetch(url, { ...options, headers });
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : await res.text();

      if (!res.ok) {
        const message = typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
        throw new Error(message);
      }
      return data as T;
    },
    [token]
  );

  const setLanguage = useCallback(
    (lang: string) => {
      setLanguageState(lang);
      if (token) {
        fetch('/api/auth/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ preferred_language: lang }),
        }).catch(() => {});
      }
    },
    [token]
  );

  const t = useCallback((key: string) => translate(language, key), [language]);

  const login = useCallback(async (identifier: string, password: string): Promise<User> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Sign in failed.');
    setToken(data.token);
    setUser(data.user);
    if (data.user?.preferred_language) {
      setLanguageState(data.user.preferred_language);
    }
    return data.user;
  }, []);

  const sendRegistrationOtp = useCallback(async (mobile: string): Promise<{ developmentOtp?: string }> => {
    const res = await fetch('/api/auth/register/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not send verification code.');
    return { developmentOtp: data.developmentOtp };
  }, []);

  const register = useCallback(async (payload: Record<string, any>): Promise<User> => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Registration failed.');
    setToken(data.token);
    setUser(data.user);
    if (data.user?.preferred_language) {
      setLanguageState(data.user.preferred_language);
    }
    return data.user;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    const data = await apiFetch<{ user: User }>('/api/auth/me');
    setUser(data.user);
  }, [token, apiFetch]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        language,
        setLanguage,
        t,
        login,
        sendRegistrationOtp,
        register,
        logout,
        refreshUser,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
