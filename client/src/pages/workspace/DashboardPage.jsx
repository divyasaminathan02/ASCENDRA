import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  Compass,
  FileText,
  Gauge,
  GraduationCap,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  SkeletonCard,
  Stat,
} from '@/components/ui';
import CountUp from '@/components/reactbits/CountUp';
import SpotlightCard from '@/components/reactbits/SpotlightCard';

function ProgressRing({ label, percent = 0, color = '#D5C4A1' }) {
  const clamped = Math.min(100, Math.max(0, percent));
  const r = 30;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex flex-col items-center text-center gap-2">
      <div className="relative h-20 w-20 flex items-center justify-center">
        <svg className="h-20 w-20 -rotate-90" viewBox="0 0 72 72" aria-hidden="true">
          <circle
            cx="36"
            cy="36"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            className="text-[#EAE1D0] dark:text-[#302B25]"
          />
          <circle
            cx="36"
            cy="36"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute text-sm font-extrabold">{clamped}%</span>
      </div>
      <span className="text-xs font-semibold text-[#5A4D3E] dark:text-[#C8BCA8]">{label}</span>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const { data: res } = await api.get('/prep/dashboard');
      return res.data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <SkeletonCard />
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        title="Could not load your dashboard"
        description="We ran into a snag loading your workspace overview."
        actionLabel="Try again"
        onAction={() => refetch()}
      />
    );
  }

  // Tailor Incoming Student Dashboard cleanly
  if (user?.role === 'incoming_student' || data?.userCategory === 'incoming_student') {
    const shortlisted = data?.shortlistedColleges || user?.interestedColleges || [];
    const companies = data?.recommendedCompanies || [];
    const stories = data?.recentExperiences || [];

    return (
      <div className="space-y-8">
        <div className="relative rounded-3xl overflow-hidden border border-[#D5C4A1]/25 bg-[#171613] text-[#E9E1D3]">
          <img
            src="/images/campus-library.jpg"
            alt="University discovery"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="relative z-10 p-7 sm:p-10 bg-gradient-to-r from-[#171613]/95 via-[#171613]/75 to-transparent flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <Badge variant="amber">Incoming Student Workspace</Badge>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold">
                Welcome, {user?.name?.split(' ')[0]}
              </h1>
              <p className="text-sm text-[#C8BCA8]">
                Research universities, inspect real employer hiring records, and learn from alumni
                before choosing your campus.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/colleges">
                <Button variant="amber">
                  <Compass className="h-4 w-4" /> Explore Colleges
                </Button>
              </Link>
              <Link to="/colleges/compare">
                <Button variant="outline" className="text-[#E9E1D3]">
                  Compare Universities
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <Stat label="Shortlisted Colleges" value={shortlisted.length} icon={GraduationCap} />
          <Stat label="Employers Featured" value={companies.length} icon={Building2} />
          <Stat label="Alumni Stories Previewed" value={stories.length} icon={Users} />
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Your Shortlisted Colleges</CardTitle>
              <CardDescription>
                {user?.interestedDegree || 'Degree'} • {user?.interestedDepartment || 'General'}
              </CardDescription>
            </div>
            <Link to="/colleges">
              <Button size="sm" variant="outline">
                Browse Directory
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {shortlisted.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="No shortlisted colleges yet"
                description="Visit the College Discovery directory to shortlist and compare universities."
                actionLabel="Explore Colleges"
                onAction={() => {}}
              />
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {shortlisted.map((c) => (
                  <Link
                    key={c.id || c._id}
                    to={`/colleges/${c.id || c._id}`}
                    className="rounded-2xl border border-[#D5C4A1]/20 p-4 hover:border-[#D5C4A1]/50 transition-colors"
                  >
                    <p className="font-bold text-sm">{c.name}</p>
                    <p className="text-xs text-[#82715D] mt-0.5">
                      {c.code} {c.city ? `• ${c.city}` : ''}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const rings = data?.progressRings || {
    readiness: 0,
    dsaMastery: 0,
    taskCompletion: 0,
    resumeScore: 0,
  };
  const funnelStages = data?.applicationFunnel?.stages || [];
  const recommended = data?.recommendedCompanies || [];
  const upcoming = data?.upcomingInterviews || [];
  const notifications = data?.recentNotifications || [];

  return (
    <div className="space-y-8">
      {/* Editorial Hero Workspace Banner */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D5C4A1]/25 bg-[#171613] text-[#E9E1D3]">
        <img
          src="/images/interview-prep.jpg"
          alt="Preparation workspace"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="relative z-10 p-6 sm:p-9 bg-gradient-to-r from-[#171613]/95 via-[#171613]/80 to-transparent flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="amber">
                {user?.role === 'alumni' ? 'Alumni Mentor Workspace' : 'Current Student Workspace'}
              </Badge>
              {data?.hasSampleData && <Badge variant="neutral">Sample data</Badge>}
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight">
              Welcome back, {user?.name?.split(' ')[0]}
            </h1>
            <p className="text-sm text-[#C8BCA8]">
              Rise ready — your placement & career overview for {user?.college?.name || 'ASCENDRA'}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/assessments">
              <Button variant="outline" size="sm" className="text-[#E9E1D3]">
                Assessments
              </Button>
            </Link>
            <Link to="/companies">
              <Button variant="outline" size="sm" className="text-[#E9E1D3]">
                Companies
              </Button>
            </Link>
            <Link to="/drives">
              <Button variant="amber" size="sm">
                Placement Tracker <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Top CountUp Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat
          label="Readiness Score"
          value={<CountUp to={data?.readinessScore ?? 0} duration={1.1} suffix="/100" />}
          helper="Overall placement readiness"
          icon={Gauge}
          badge={data?.hasSampleData ? 'Sample' : 'Live'}
          badgeVariant={data?.hasSampleData ? 'amber' : 'success'}
        />
        <Stat
          label="Campus Drives"
          value={<CountUp to={data?.openDrivesCount ?? 0} duration={1} />}
          helper="Open or upcoming"
          icon={Briefcase}
        />
        <Stat
          label="Tracked Applications"
          value={<CountUp to={data?.applicationsCount ?? 0} duration={1} />}
          helper={`${data?.applicationFunnel?.offers ?? 0} offer(s)`}
          icon={Sparkles}
        />
        <Stat
          label="Resume Score"
          value={
            data?.latestResumeScore != null ? (
              <CountUp to={data.latestResumeScore} duration={1} suffix="%" />
            ) : (
              '—'
            )
          }
          helper={`${data?.completedTasksCount ?? 0}/${data?.totalTasksCount ?? 0} tasks done`}
          icon={FileText}
        />
      </div>

      {/* Progress Rings + Application Funnel */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Preparation Progress</CardTitle>
            <CardDescription>Daily balance across core placement pillars</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-6 pt-4">
            <ProgressRing label="Readiness" percent={rings.readiness} color="#D5C4A1" />
            <ProgressRing label="DSA Mastery" percent={rings.dsaMastery} color="#82715D" />
            <ProgressRing label="Study Tasks" percent={rings.taskCompletion} color="#79B88E" />
            <ProgressRing label="Resume" percent={rings.resumeScore} color="#E9E1D3" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Application Funnel</CardTitle>
            <CardDescription>Your progress across recruitment stages</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelStages}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={resolvedTheme === 'dark' ? '#302B25' : '#E5D8BE'}
                />
                <XAxis dataKey="stage" tick={{ fontSize: 12, fill: '#A99B87' }} />
                <YAxis allowDecimals={false} tick={{ fill: '#A99B87' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#211D19',
                    border: '1px solid rgba(213,196,161,0.25)',
                    borderRadius: '12px',
                    color: '#E9E1D3',
                  }}
                />
                <Bar dataKey="count" fill="#D5C4A1" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recommended Companies */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-semibold tracking-tight">
              Recommended Companies for You
            </h2>
            <p className="text-xs text-[#82715D]">
              Matched to your skills:{' '}
              {(user?.skills || []).slice(0, 5).join(', ') || 'Add skills in Profile'}
            </p>
          </div>
          <Link to="/companies" className="text-xs font-semibold text-[#D5C4A1] hover:underline">
            View all companies
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recommended.map((comp) => (
            <Link key={comp.id} to={`/companies/${comp.id}`} className="block">
              <SpotlightCard theme={resolvedTheme} className="rounded-2xl p-5 h-full">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="success">{comp.matchPercent}% match</Badge>
                    {comp.isSample && <Badge variant="amber">SAMPLE</Badge>}
                  </div>
                  <h3 className="font-bold text-sm">{comp.name}</h3>
                  <p className="text-xs font-semibold text-[#D5C4A1]">
                    {comp.averagePackageLpa > 0
                      ? `${comp.averagePackageLpa} LPA`
                      : comp.primaryCategory || comp.industry || 'Skill match'}
                  </p>
                  {comp.missingSkills?.length > 0 && (
                    <p className="text-[11px] text-[#82715D]">
                      Grow: {comp.missingSkills.slice(0, 2).join(', ')}
                    </p>
                  )}
                </div>
              </SpotlightCard>
            </Link>
          ))}
        </div>
      </div>

      {/* Upcoming Interviews, Tasks Due, Recent Notifications */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4 text-[#D5C4A1]" aria-hidden="true" />
              Upcoming Interviews
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcoming.length === 0 ? (
              <p className="text-xs text-[#82715D]">No upcoming dates yet.</p>
            ) : (
              upcoming.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#82715D]/20 dark:border-[#D5C4A1]/15 p-3 text-xs space-y-0.5"
                >
                  <p className="font-bold">{item.company}</p>
                  <p className="text-[#82715D]">
                    {item.round} &bull; {new Date(item.date).toLocaleDateString()}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckSquare className="h-4 w-4 text-[#D5C4A1]" aria-hidden="true" />
                Tasks Due
              </CardTitle>
              <Link to="/study-plan" className="text-xs font-semibold text-[#D5C4A1] hover:underline">
                Open planner
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data?.tasksDue || []).length === 0 ? (
              <p className="text-xs text-[#82715D]">All study tasks completed!</p>
            ) : (
              data.tasksDue.slice(0, 4).map((task) => (
                <div
                  key={task._id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#82715D]/20 dark:border-[#D5C4A1]/15 p-3 text-xs"
                >
                  <span className="font-semibold truncate">{task.title}</span>
                  <Badge variant={task.priority === 'high' ? 'danger' : 'neutral'}>
                    {task.priority}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-[#D5C4A1]" aria-hidden="true" />
                Recent Notifications
              </CardTitle>
              <Link to="/notifications" className="text-xs font-semibold text-[#D5C4A1] hover:underline">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {notifications.length === 0 ? (
              <p className="text-xs text-[#82715D]">No recent notifications.</p>
            ) : (
              notifications.slice(0, 4).map((n) => (
                <div
                  key={n._id}
                  className="rounded-xl border border-[#82715D]/20 dark:border-[#D5C4A1]/15 p-3 text-xs space-y-0.5"
                >
                  <p className="font-bold">{n.title}</p>
                  <p className="text-[#82715D] line-clamp-1">{n.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
