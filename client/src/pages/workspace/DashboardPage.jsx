import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Bell,
  Briefcase,
  Calendar,
  CheckSquare,
  FileText,
  Gauge,
  Sparkles,
} from 'lucide-react';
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

function ProgressRing({ label, percent = 0, color = '#4f46e5' }) {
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
            className="text-slate-200 dark:text-slate-800"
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
      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{label}</span>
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
        description="We ran into a snag loading your placement overview."
        actionLabel="Try again"
        onAction={() => refetch()}
      />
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.name?.split(' ')[0]}
            </h1>
            {data?.hasSampleData && <Badge variant="amber">Sample data</Badge>}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Rise ready — your personalized prep snapshot for {user?.college?.name}.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/companies">
            <Button variant="outline" size="sm">
              Explore Companies
            </Button>
          </Link>
          <Link to="/drives">
            <Button size="sm">
              Kanban Tracker
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Top CountUp Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat
          label="Readiness Score"
          value={<CountUp to={data?.readinessScore ?? 0} duration={1.1} suffix="/100" />}
          helper="Overall placement readiness"
          icon={Gauge}
          badge={data?.hasSampleData ? 'Sample data' : 'Live'}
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
            <CardTitle>Preparation Progress Rings</CardTitle>
            <CardDescription>Daily balance across key pillars</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-6 pt-4">
            <ProgressRing label="Readiness" percent={rings.readiness} color="#4f46e5" />
            <ProgressRing label="DSA Mastery" percent={rings.dsaMastery} color="#7c3aed" />
            <ProgressRing label="Study Tasks" percent={rings.taskCompletion} color="#10b981" />
            <ProgressRing label="Resume" percent={rings.resumeScore} color="#f59e0b" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Application Funnel</CardTitle>
            <CardDescription>Your progress across placement stages</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelStages}>
                <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recommended Companies matched to student skills */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">Recommended Companies for You</h2>
            <p className="text-xs text-slate-500">
              Matched to your profile skills: {(user?.skills || []).slice(0, 5).join(', ') || 'Add skills in Profile'}
            </p>
          </div>
          <Link to="/companies" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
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
                  <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    {comp.averagePackageLpa > 0
                      ? `${comp.averagePackageLpa} LPA`
                      : comp.primaryCategory || comp.industry || 'Skill match'}
                  </p>
                  {comp.missingSkills?.length > 0 && (
                    <p className="text-[11px] text-slate-500">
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
              <Calendar className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              Upcoming Interviews
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcoming.length === 0 ? (
              <p className="text-xs text-slate-500">No upcoming dates yet.</p>
            ) : (
              upcoming.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 text-xs space-y-0.5"
                >
                  <p className="font-bold">{item.company}</p>
                  <p className="text-slate-500">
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
                <CheckSquare className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Tasks Due
              </CardTitle>
              <Link to="/study-plan" className="text-xs font-semibold text-indigo-600 hover:underline">
                Open planner
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data?.tasksDue || []).length === 0 ? (
              <p className="text-xs text-slate-500">All study tasks completed!</p>
            ) : (
              data.tasksDue.slice(0, 4).map((task) => (
                <div
                  key={task._id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 dark:border-slate-800 p-3 text-xs"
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
                <Bell className="h-4 w-4 text-amber-500" aria-hidden="true" />
                Recent Notifications
              </CardTitle>
              <Link to="/notifications" className="text-xs font-semibold text-indigo-600 hover:underline">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">No recent notifications.</p>
            ) : (
              notifications.slice(0, 4).map((n) => (
                <div
                  key={n._id}
                  className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 text-xs space-y-0.5"
                >
                  <p className="font-bold">{n.title}</p>
                  <p className="text-slate-500 line-clamp-1">{n.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
