import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Stat,
  useToast,
} from '@/components/ui';
import { triggerAdminExportDownload } from '@/components/admin/CollegeStudentsAlumniTab';

const CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

const SUPERADMIN_REPORTS = [
  { key: 'platform_users', title: 'Platform User Report', desc: 'All registered incoming students, current students, alumni, and admins.' },
  { key: 'college_activity', title: 'College Directory & Status Report', desc: 'Participating institutions with verification status and location.' },
  { key: 'company_directory', title: 'Company Directory Report', desc: 'Global verified employers with domains, HQ, and classification.' },
  { key: 'global_placements', title: 'Global Placement Records Report', desc: 'Cross-college recruitment records, selection metrics, and status.' },
  { key: 'verification_activity', title: 'Verification Activity Report', desc: 'Audit trail of approvals, rejections, merges, and compliance events.' },
  { key: 'admin_activity', title: 'Administrative Activity Report', desc: 'Platform-wide administrative changes and export logs.' },
];

export function SuperadminOverviewTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['superadmin-analytics'],
    queryFn: async () => {
      const { data } = await api.get('/superadmin/analytics');
      return data.data;
    },
  });

  const moderatePostMutation = useMutation({
    mutationFn: ({ id, moderationStatus }) =>
      api.patch(`/superadmin/moderation/posts/${id}`, { moderationStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-analytics'] });
      toast({ title: 'Post moderation updated', type: 'success' });
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-sm text-slate-500">Loading platform analytics...</CardContent>
      </Card>
    );
  }

  const t = analytics?.totals || {};
  const roleData = (analytics?.usersByRole || []).map((r) => ({
    name: r.role.replace(/_/g, ' '),
    value: r.count,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <Stat label="Total Users" value={t.usersCount ?? 0} />
        <Stat label="Incoming Students" value={t.incomingStudentsCount ?? 0} />
        <Stat label="Current Students" value={t.currentStudentsCount ?? 0} />
        <Stat label="Alumni" value={t.alumniCount ?? 0} />
        <Stat label="Colleges" value={t.collegesCount ?? 0} />
        <Stat label="Global Companies" value={t.companiesCount ?? 0} />
        <Stat label="Placement Records" value={t.totalPlacementRecords ?? 0} />
        <Stat label="Verified Placements" value={t.verifiedPlacementRecords ?? 0} />
        <Stat label="Pending Placements" value={t.pendingPlacementRecords ?? 0} />
        <Stat label="Interview Stories" value={t.experiencesCount ?? 0} />
        <Stat label="Assessments" value={t.assessmentsCount ?? 0} />
        <Stat label="College Admins" value={t.collegeAdminsCount ?? 0} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-indigo-500" aria-hidden="true" />
              User Registration Trends
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {(analytics?.userRegistrationTrends || []).length === 0 ? (
              <EmptyState title="No registration trend data yet" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.userRegistrationTrends}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="users" stroke="#6366f1" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">User Category Distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {roleData.length === 0 ? (
              <EmptyState title="No user distribution yet" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={roleData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={(entry) => `${entry.name} (${entry.value})`}
                  >
                    {roleData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Placement Verification Growth by Year</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {(analytics?.placementGrowthTrends || []).length === 0 ? (
              <EmptyState title="No placement growth data yet" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.placementGrowthTrends}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="verified" name="Verified" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Administrative & Verification Activity</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {(analytics?.verificationActivity || []).length === 0 ? (
              <EmptyState title="No audit activity recorded yet" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.verificationActivity}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="actions" name="Logged Events" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Community Posts Moderation ({analytics?.recentPosts?.length || 0})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {(analytics?.recentPosts || []).map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs"
            >
              <div>
                <p className="font-semibold">{p.title}</p>
                <p className="text-slate-500">
                  {p.author?.name || 'Member'} &bull; {p.postType} &bull;{' '}
                  <Badge variant={p.moderationStatus === 'removed' ? 'danger' : 'success'}>
                    {p.moderationStatus}
                  </Badge>
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  moderatePostMutation.mutate({
                    id: p.id,
                    moderationStatus: p.moderationStatus === 'removed' ? 'active' : 'removed',
                  })
                }
              >
                {p.moderationStatus === 'removed' ? 'Restore' : 'Remove'}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function SuperadminReportsTab() {
  const { toast } = useToast();
  const [downloading, setDownloading] = useState('');

  const downloadReport = async (key, format) => {
    setDownloading(`${key}-${format}`);
    try {
      await triggerAdminExportDownload(
        `/superadmin/reports/${key}?format=${format}`,
        `ascendra-${key}.${format}`
      );
      toast({ title: `Exported ${key} (${format.toUpperCase()})`, type: 'success' });
    } catch (err) {
      toast({ title: 'Export failed', description: getApiErrorMessage(err), type: 'error' });
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold">Global Platform Reports & Exports</h2>
        <p className="text-xs text-slate-500">
          Generate CSV or Excel reports across colleges, companies, placements, users, and governance logs. All export events are recorded in AuditLog.
        </p>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {SUPERADMIN_REPORTS.map((r) => (
          <Card key={r.key}>
            <CardContent className="p-5 flex flex-col justify-between gap-4 h-full">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-indigo-500" aria-hidden="true" />
                  <h3 className="font-bold text-sm">{r.title}</h3>
                </div>
                <p className="text-xs text-slate-500">{r.desc}</p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  loading={downloading === `${r.key}-csv`}
                  onClick={() => downloadReport(r.key, 'csv')}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> CSV
                </Button>
                <Button
                  size="sm"
                  loading={downloading === `${r.key}-xlsx`}
                  onClick={() => downloadReport(r.key, 'xlsx')}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> XLSX
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
