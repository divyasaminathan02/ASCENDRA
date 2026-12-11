import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  MessageSquareText,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { cn } from '@/utils/cn';

const COLLEGE_ADMIN_SUBNAV = [
  { tab: 'overview', label: 'Overview', icon: BarChart3 },
  { tab: 'students', label: 'Students', icon: Users },
  { tab: 'alumni', label: 'Alumni', icon: GraduationCap },
  { tab: 'placement-records', label: 'Placements', icon: Briefcase },
  { tab: 'catalog', label: 'Companies', icon: Building2 },
  { tab: 'assessments', label: 'Assessments', icon: ClipboardCheck },
  { tab: 'moderation', label: 'Interview Experiences', icon: MessageSquareText },
  { tab: 'college-profile', label: 'College Profile', icon: Award },
  { tab: 'departments', label: 'Departments', icon: Layers },
  { tab: 'reports', label: 'Reports', icon: FileSpreadsheet },
  { tab: 'notifications', label: 'Notifications', icon: Bell },
  { tab: 'audit', label: 'Audit Activity', icon: Activity },
  { tab: 'settings', label: 'Settings', icon: Settings },
];

const SUPERADMIN_SUBNAV = [
  { tab: 'overview', label: 'Global Overview', icon: BarChart3 },
  { tab: 'colleges', label: 'Colleges', icon: Building2 },
  { tab: 'companies', label: 'Companies', icon: Briefcase },
  { tab: 'users', label: 'Users', icon: Users },
  { tab: 'admins', label: 'College Admins', icon: UserCheck },
  { tab: 'placements', label: 'Placements', icon: Layers },
  { tab: 'experiences', label: 'Interview Experiences', icon: MessageSquareText },
  { tab: 'assessments', label: 'Assessments', icon: ClipboardCheck },
  { tab: 'verification', label: 'Verification Centre', icon: ShieldCheck },
  { tab: 'reports', label: 'Reports & Analytics', icon: FileSpreadsheet },
  { tab: 'audit', label: 'Audit Logs', icon: Activity },
  { tab: 'settings', label: 'Platform Settings', icon: Settings },
];

export function AdminSidebarSubnav({ baseTo, role, collapsed, onNavigate }) {
  const location = useLocation();
  if (collapsed) return null;

  const isCollegeRoute = baseTo === '/admin/college' && role === 'admin';
  const isSuperRoute = baseTo === '/superadmin/colleges' && role === 'superadmin';
  if (!isCollegeRoute && !isSuperRoute) return null;

  const items = isCollegeRoute ? COLLEGE_ADMIN_SUBNAV : SUPERADMIN_SUBNAV;
  const searchParams = new URLSearchParams(location.search);
  const currentTab = searchParams.get('tab') || (isCollegeRoute ? 'overview' : 'overview');
  const onSameBase = location.pathname === baseTo;

  return (
    <div className="ml-4 mt-1 space-y-0.5 border-l border-[#D5C4A1]/25 pl-2.5">
      {items.map((sub) => {
        const SubIcon = sub.icon;
        const active = onSameBase && currentTab === sub.tab;
        return (
          <Link
            key={sub.tab}
            to={`${baseTo}?tab=${sub.tab}`}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
              active
                ? 'bg-[#C45526]/15 text-[#C45526] dark:bg-[#E07A4F]/20 dark:text-[#E07A4F] font-semibold'
                : 'text-[#5A4D3E] dark:text-[#A99B87] hover:bg-[#E8D5B7]/25 dark:hover:bg-[#3A281E]/40 hover:text-[#1C1613] dark:hover:text-[#F4E6D3]'
            )}
          >
            <SubIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{sub.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
