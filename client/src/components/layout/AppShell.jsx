import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Database,
  FileText,
  Gauge,
  GraduationCap,
  Languages,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  MessageSquareText,
  Mic,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UserCircle,
  Users,
  Video,
} from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import { Badge, Drawer } from '@/components/ui';
import { cn } from '@/utils/cn';

import { AdminSidebarSubnav } from './AdminSidebarSubnav';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['incoming_student', 'student', 'alumni', 'admin', 'superadmin'] },
  { to: '/colleges', label: 'Discover Colleges', icon: GraduationCap, roles: ['incoming_student', 'student', 'alumni', 'admin', 'superadmin'] },
  { to: '/community', label: 'Student Community', icon: Users, roles: ['incoming_student', 'student', 'alumni', 'admin', 'superadmin'] },
  { to: '/companies', label: 'Company Directory', icon: Building2, roles: ['incoming_student', 'student', 'alumni', 'admin', 'superadmin'] },
  { to: '/experiences', label: 'Alumni Experiences', icon: MessageSquareText, roles: ['incoming_student', 'student', 'alumni', 'admin', 'superadmin'] },
  { to: '/analytics', label: 'College Analytics', icon: BarChart3, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/assessments', label: 'Assessments & Tests', icon: ClipboardCheck, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/drives', label: 'Drives & Applications', icon: Briefcase, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/study-plan', label: 'Study Planner & DSA', icon: BookOpen, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/resume', label: 'AI Resume Analyzer', icon: FileText, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/ai/readiness', label: 'Readiness Engine', icon: Gauge, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/interviews', label: 'AI Mock Interviews', icon: Mic, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/student/live-interview', label: 'Live Interview Room', icon: Video, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/ai/english', label: 'English Practice', icon: Languages, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/ai/analytics', label: 'AI Analytics & RAG', icon: LineChart, roles: ['student', 'alumni', 'admin', 'superadmin'] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['incoming_student', 'student', 'alumni', 'admin', 'superadmin'] },
  { to: '/admin/college', label: 'College Admin', icon: ShieldCheck, roles: ['admin', 'superadmin'] },
  { to: '/admin/knowledge-base', label: 'Knowledge Base', icon: Database, roles: ['admin', 'superadmin'] },
  { to: '/superadmin/colleges', label: 'Super Admin', icon: Building2, roles: ['superadmin'] },
];

const ROLE_LABELS = {
  incoming_student: 'Incoming Student',
  student: 'Current Student',
  alumni: 'Alumni',
  admin: 'College Admin',
  superadmin: 'Super Admin',
};

export function AppShell() {
  const { user, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await api.get('/notifications');
      return data.data;
    },
    refetchInterval: 45000,
  });

  const { data: searchResults } = useQuery({
    queryKey: ['global-search', debouncedQuery],
    queryFn: async () => {
      const { data } = await api.get('/search', { params: { q: debouncedQuery } });
      return data.data;
    },
    enabled: debouncedQuery.length >= 2,
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    onError: () => {},
  });

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));
  const unreadCount = notifData?.unreadCount || 0;
  const notifications = notifData?.notifications || [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLinks = (onNavigate) => (
    <nav aria-label="Primary workspace navigation" className="space-y-1 px-3 py-4">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.to}>
            <NavLink
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all',
                  isActive
                    ? 'bg-[#82715D] text-[#FAF6EE] dark:bg-[#D5C4A1] dark:text-[#171613] shadow-sm'
                    : 'text-[#3E362C] dark:text-[#C8BCA8] hover:bg-[#EAE1D0]/70 dark:hover:bg-[#302B25]',
                  collapsed && 'justify-center px-2'
                )
              }
              title={collapsed ? item.label : undefined}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
            <AdminSidebarSubnav
              baseTo={item.to}
              role={user?.role}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)] editorial-grain">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] rounded-xl bg-[#D5C4A1] px-4 py-2 text-sm font-semibold text-[#171613]"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col border-r border-[#82715D]/25 dark:border-[#D5C4A1]/15 bg-[#FAF6EE] dark:bg-[#211D19] transition-all duration-200 shrink-0',
          collapsed ? 'w-20' : 'w-64'
        )}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-[#82715D]/20 dark:border-[#D5C4A1]/12">
          <Link to="/" className="focus-visible:outline-none">
            {collapsed ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#171613] border border-[#D5C4A1]/50 text-[#D5C4A1] font-editorial font-bold">
                A
              </span>
            ) : (
              <AscendraLogo size="sm" showTagline />
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-xl p-1.5 text-[#82715D] hover:bg-[#EAE1D0] dark:hover:bg-[#302B25]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        {!collapsed && (
          <div className="p-4 m-3 rounded-2xl bg-[#D5C4A1]/15 dark:bg-[#302B25]/70 border border-[#82715D]/25 dark:border-[#D5C4A1]/20">
            <div className="flex items-center gap-2 text-xs font-bold text-[#82715D] dark:text-[#D5C4A1]">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>
                {user?.role === 'incoming_student' ? 'College Explorer' : 'College Workspace'}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[#211D19] dark:text-[#E9E1D3] line-clamp-2">
              {user?.role === 'incoming_student'
                ? `${user?.interestedColleges?.length || 0} Shortlisted Colleges`
                : user?.college?.name || 'ASCENDRA Campus'}
            </p>
            {user?.college?.isSample && (
              <Badge variant="amber" className="mt-2">
                SAMPLE DEMO
              </Badge>
            )}
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        title="ASCENDRA Navigation"
        side="left"
      >
        <AscendraLogo size="sm" showTagline className="mb-4" />
        {renderNavLinks(() => setMobileNavOpen(false))}
      </Drawer>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 glass-surface border-b border-[#82715D]/20 dark:border-[#D5C4A1]/15 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-xl p-2 text-[#5A4D3E] dark:text-[#D5C4A1] hover:bg-[#EAE1D0] dark:hover:bg-[#302B25]"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Search bar */}
            <div className="relative w-full max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#82715D]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search drives, companies, or alumni stories..."
                aria-label="Search drives and interview experiences"
                className="w-full h-10 rounded-xl border border-[#82715D]/30 dark:border-[#D5C4A1]/20 bg-[#FFFDF8] dark:bg-[#171613]/90 pl-9 pr-3 text-sm text-[#171613] dark:text-[#E9E1D3] placeholder:text-[#82715D] focus:border-[#D5C4A1] focus:outline-none"
              />
              {debouncedQuery.length >= 2 && searchResults && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl border border-[#82715D]/25 dark:border-[#D5C4A1]/20 bg-[#FAF6EE] dark:bg-[#211D19] shadow-2xl p-3 z-40 space-y-2">
                  {searchResults.drives.length === 0 && searchResults.experiences.length === 0 ? (
                    <p className="text-xs text-[#82715D] py-2 px-2">No matches found yet.</p>
                  ) : (
                    <>
                      {searchResults.drives.map((d) => (
                        <button
                          key={d._id}
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            navigate('/drives');
                          }}
                          className="w-full text-left rounded-xl px-3 py-2 text-xs hover:bg-[#EAE1D0] dark:hover:bg-[#302B25]"
                        >
                          <span className="font-bold text-[#82715D] dark:text-[#D5C4A1]">Drive: </span>
                          <span className="font-medium">{d.title}</span>
                        </button>
                      ))}
                      {searchResults.experiences.map((e) => (
                        <button
                          key={e._id}
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            navigate('/experiences');
                          }}
                          className="w-full text-left rounded-xl px-3 py-2 text-xs hover:bg-[#EAE1D0] dark:hover:bg-[#302B25]"
                        >
                          <span className="font-bold text-[#82715D] dark:text-[#D5C4A1]">Story: </span>
                          <span className="font-medium">
                            {e.companyName} — {e.role}
                          </span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleTheme(true)}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              className="rounded-xl p-2 text-[#5A4D3E] dark:text-[#D5C4A1] hover:bg-[#EAE1D0] dark:hover:bg-[#302B25]"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileMenuOpen(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={notifOpen}
                className="relative rounded-xl p-2 text-[#5A4D3E] dark:text-[#D5C4A1] hover:bg-[#EAE1D0] dark:hover:bg-[#302B25]"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5 rounded-full bg-[#D5C4A1] ring-2 ring-[#211D19]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#82715D]/30 dark:border-[#D5C4A1]/20 bg-[#FAF6EE] dark:bg-[#211D19] shadow-2xl p-3 z-40">
                  <div className="flex items-center justify-between px-2 pb-2 border-b border-[#82715D]/15 dark:border-[#D5C4A1]/15">
                    <span className="text-sm font-bold">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllReadMutation.mutate()}
                        className="text-xs font-semibold text-[#82715D] dark:text-[#D5C4A1] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#82715D]/10 dark:divide-[#D5C4A1]/10">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#82715D]">All caught up!</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            'py-2.5 px-2 text-xs space-y-0.5',
                            !n.isRead && 'bg-[#D5C4A1]/15 rounded-xl'
                          )}
                        >
                          <p className="font-semibold text-[#171613] dark:text-[#E9E1D3]">
                            {n.title}
                          </p>
                          <p className="text-[#5A4D3E] dark:text-[#A99B87]">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="pt-2 border-t border-[#82715D]/15 dark:border-[#D5C4A1]/15 text-center">
                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-semibold text-[#82715D] dark:text-[#D5C4A1] hover:underline"
                    >
                      Open Notification Center
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Profile menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label="Open profile menu"
                aria-expanded={profileMenuOpen}
                className="flex items-center gap-2 rounded-xl border border-[#82715D]/25 dark:border-[#D5C4A1]/20 bg-[#FFFDF8] dark:bg-[#211D19] px-2.5 py-1.5 hover:bg-[#EAE1D0]/60 dark:hover:bg-[#302B25]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#171613] border border-[#D5C4A1]/40 text-xs font-bold text-[#D5C4A1]">
                  {user?.name?.[0]?.toUpperCase() || 'A'}
                </span>
                <span className="hidden sm:block text-left leading-tight">
                  <span className="block text-xs font-bold text-[#171613] dark:text-[#E9E1D3] max-w-[120px] truncate">
                    {user?.name}
                  </span>
                  <span className="block text-[10px] uppercase tracking-wider text-[#82715D] dark:text-[#D5C4A1] font-semibold">
                    {ROLE_LABELS[user?.role] || user?.role}
                  </span>
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#82715D]/25 dark:border-[#D5C4A1]/20 bg-[#FAF6EE] dark:bg-[#211D19] shadow-2xl p-2 z-40">
                  <div className="px-3 py-2 border-b border-[#82715D]/15 dark:border-[#D5C4A1]/15">
                    <p className="text-xs font-bold truncate">{user?.name}</p>
                    <p className="text-[11px] text-[#82715D] truncate">{user?.email}</p>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#211D19] dark:text-[#E9E1D3] hover:bg-[#EAE1D0] dark:hover:bg-[#302B25]"
                  >
                    <UserCircle className="h-4 w-4" aria-hidden="true" />
                    <span>My Profile</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#B34038] dark:text-[#E07D75] hover:bg-[#B34038]/10"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
