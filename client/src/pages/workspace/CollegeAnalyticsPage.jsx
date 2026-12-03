import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Briefcase, Building2, TrendingUp } from 'lucide-react';
import { api } from '@/api/client';
import { useTheme } from '@/context/ThemeContext';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  SkeletonCard,
  Stat,
} from '@/components/ui';
import CountUp from '@/components/reactbits/CountUp';

const COLORS = ['#4f46e5', '#7c3aed', '#f59e0b', '#10b981', '#0ea5e9'];

export function CollegeAnalyticsPage() {
  const { resolvedTheme } = useTheme();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['college-analytics'],
    queryFn: async () => {
      const { data: res } = await api.get('/companies/analytics/college');
      return res.data;
    },
  });

  if (isLoading) return <SkeletonCard />;
  if (isError) {
    return (
      <EmptyState title="Could not load college analytics" actionLabel="Retry" onAction={() => refetch()} />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight">College Placement Analytics</h1>
            {data?.hasSampleData && <Badge variant="amber">Sample data</Badge>}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Source: {data?.source} &bull; Last updated{' '}
            {data?.lastUpdated ? new Date(data.lastUpdated).toLocaleDateString() : '—'}
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat
          label="Companies Visited"
          value={<CountUp to={data?.summary?.companiesVisited ?? 0} />}
          icon={Building2}
        />
        <Stat
          label="Total Recorded Offers"
          value={<CountUp to={data?.summary?.totalOffersRecorded ?? 0} />}
          icon={TrendingUp}
        />
        <Stat
          label="Active Campus Drives"
          value={<CountUp to={data?.summary?.activeDrives ?? 0} />}
          icon={Briefcase}
        />
        <Stat
          label="Verified Alumni Stories"
          value={<CountUp to={data?.summary?.verifiedStories ?? 0} />}
          icon={Award}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Offers by Year</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.offersByYear || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="year" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="offers" fill="#4f46e5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Hired Roles</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.topRoles || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="role" tick={{ fontSize: 10 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="hires" fill="#7c3aed" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Branch-wise Placement Trends</CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data?.branchTrends || []}
                dataKey="hires"
                nameKey="branch"
                innerRadius={55}
                outerRadius={95}
                paddingAngle={4}
              >
                {(data?.branchTrends || []).map((entry, idx) => (
                  <Cell key={entry.branch} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
