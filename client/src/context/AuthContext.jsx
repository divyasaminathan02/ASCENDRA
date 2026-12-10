import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, setAccessToken, setOnUnauthorized } from '@/api/client';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const { setTheme } = useTheme();

  const applyAuthenticatedUser = useCallback(
    (userData, token) => {
      if (token) setAccessToken(token);
      setUser(userData);
      if (userData?.themePreference && userData.themePreference !== 'system') {
        setTheme(userData.themePreference, false);
      }
    },
    [setTheme]
  );

  const queryClient = useQueryClient();
  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== 'public-colleges',
    });
  }, [queryClient]);

  useEffect(() => {
    setOnUnauthorized(clearSession);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const { data } = await api.post('/auth/refresh');
        if (active && data?.data?.user) {
          applyAuthenticatedUser(data.data.user, data.data.accessToken);
        }
      } catch {
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsInitializing(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, [applyAuthenticatedUser]);

  const login = useCallback(
    async (credentials) => {
      const { data } = await api.post('/auth/login', credentials);
      applyAuthenticatedUser(data.data.user, data.data.accessToken);
      return data.data;
    },
    [applyAuthenticatedUser]
  );

  const register = useCallback(
    async (payload) => {
      const { data } = await api.post('/auth/register', payload);
      applyAuthenticatedUser(data.data.user, data.data.accessToken);
      return data.data;
    },
    [applyAuthenticatedUser]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const { data } = await api.get('/profile');
    setUser(data.data);
    return data.data;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isInitializing,
        login,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
