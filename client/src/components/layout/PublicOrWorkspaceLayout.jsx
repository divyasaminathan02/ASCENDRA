import { Link, Outlet } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import { Button } from '@/components/ui';
import { AppShell } from './AppShell';

/**
 * Renders inside AppShell when signed in, or provides a cohesive editorial navigation bar
 * when public/incoming visitors browse Discovery, Community, or Alumni Experiences before login.
 */
export function PublicOrWorkspaceLayout() {
  const { isAuthenticated, isInitializing } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[#82715D]">
        Loading ASCENDRA...
      </div>
    );
  }

  if (isAuthenticated) {
    return <AppShell />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] editorial-grain">
      <header className="sticky top-0 z-40 glass-surface border-b border-[#82715D]/20 dark:border-[#D5C4A1]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label="ASCENDRA Home">
            <AscendraLogo size="sm" showTagline />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold uppercase tracking-[0.12em] text-[#5A4D3E] dark:text-[#C8BCA8]">
            <Link to="/colleges" className="hover:text-[#D5C4A1] transition-colors">
              Discover Colleges
            </Link>
            <Link to="/colleges/compare" className="hover:text-[#D5C4A1] transition-colors">
              Compare Colleges
            </Link>
            <Link to="/community" className="hover:text-[#D5C4A1] transition-colors">
              Community
            </Link>
            <Link to="/experiences" className="hover:text-[#D5C4A1] transition-colors">
              Alumni Experiences
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleTheme(false)}
              aria-label="Toggle theme"
              className="rounded-xl p-2 text-[#82715D] dark:text-[#D5C4A1] hover:bg-[#302B25]/40"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/login">
              <Button size="sm" variant="outline">
                Login
              </Button>
            </Link>
            <Link to="/register">
              <Button size="sm" variant="amber">
                Join ASCENDRA
              </Button>
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
