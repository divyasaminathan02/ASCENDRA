import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@/api/client';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'ascendra_theme';

function resolveTheme(preference) {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(() => {
    return localStorage.getItem(STORAGE_KEY) || 'light';
  });
  const [resolvedTheme, setResolvedTheme] = useState(() => resolveTheme(preference));

  useEffect(() => {
    const root = document.documentElement;
    const nextResolved = resolveTheme(preference);
    setResolvedTheme(nextResolved);
    root.classList.toggle('dark', nextResolved === 'dark');
    localStorage.setItem(STORAGE_KEY, preference);
  }, [preference]);

  useEffect(() => {
    if (preference !== 'system') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const nextResolved = resolveTheme('system');
      setResolvedTheme(nextResolved);
      document.documentElement.classList.toggle('dark', nextResolved === 'dark');
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [preference]);

  const setTheme = useCallback(async (nextPref, persistToServer = false) => {
    setPreference(nextPref);
    if (persistToServer) {
      try {
        await api.patch('/profile/theme', { themePreference: nextPref });
      } catch {
        // Keep local preference even if offline
      }
    }
  }, []);

  const toggleTheme = useCallback(
    (persistToServer = false) => {
      const next = resolvedTheme === 'dark' ? 'light' : 'dark';
      return setTheme(next, persistToServer);
    },
    [resolvedTheme, setTheme]
  );

  return (
    <ThemeContext.Provider value={{ preference, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
