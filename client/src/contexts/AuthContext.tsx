'use client';

import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  AuthProvider,
  AuthUser,
  getAuthProviders,
  getCurrentUser,
  getOAuthUrl,
  loginWithPassword,
  logoutSession,
} from '../services/authService';

type AuthContextType = {
  user: AuthUser | null;
  providers: AuthProvider[];
  isAuthenticated: boolean;
  isCheckingAuth: boolean;
  login: (usuario: string, senha: string) => Promise<void>;
  logout: () => Promise<void>;
  startOAuth: (provider: AuthProvider['id']) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProviderComponent({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [providers, setProviders] = useState<AuthProvider[]>([]);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function hydrateAuth() {
      try {
        const [providerList, currentUser] = await Promise.all([
          getAuthProviders().catch(() => []),
          window.localStorage.getItem('auth_token') ? getCurrentUser() : null,
        ]);

        if (!mounted) return;
        setProviders(providerList);
        setUser(currentUser);
      } catch {
        window.localStorage.removeItem('auth_token');
        if (mounted) setUser(null);
      } finally {
        if (mounted) setIsCheckingAuth(false);
      }
    }

    hydrateAuth();

    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(
    async (usuario: string, senha: string) => {
      const result = await loginWithPassword(usuario, senha);
      window.localStorage.setItem('auth_token', result.token);
      setUser(result.user);
      router.push('/');
    },
    [router]
  );

  const logout = useCallback(async () => {
    try {
      await logoutSession();
    } finally {
      window.localStorage.removeItem('auth_token');
      setUser(null);
      router.push('/login');
    }
  }, [router]);

  const startOAuth = useCallback(async (provider: AuthProvider['id']) => {
    const authUrl = await getOAuthUrl(provider);
    window.location.href = authUrl;
  }, []);

  const value = useMemo(
    () => ({
      user,
      providers,
      isAuthenticated: Boolean(user),
      isCheckingAuth,
      login,
      logout,
      startOAuth,
    }),
    [isCheckingAuth, login, logout, providers, startOAuth, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProviderComponent');
  }

  return context;
}
