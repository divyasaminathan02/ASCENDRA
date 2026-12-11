import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Download, FileSpreadsheet, Save, Settings } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, useToast } from '@/components/ui';
import { triggerAdminExportDownload } from './CollegeStudentsAlumniTab';

const COLLEGE_REPORTS = [
  { key: 'student_registration', title: 'Student Registration Report', desc: 'Enrolled current students with batch, degree, department, and readiness scores.' },
  { key: 'department_students', title: 'Department-Wise Student Report', desc: 'Aggregated student counts and average readiness per academic department.' },
  { key: 'alumni', title: 'Alumni & Mentors Report', desc: 'Graduated alumni list, companies, roles, mentorship flags, and verification.' },
  { key: 'annual_placement', title: 'Annual Placement Report', desc: 'Yearly students placed, offers, highest/average/median CTC summary.' },
  { key: 'company_recruitment', title: 'Company-Wise Recruitment Report', desc: 'Documented recruiters, roles, drive types, and selection counts.' },
  { key: 'department_placement', title: 'Department-Wise Placement Report', desc: 'Eligible, placed, placement percentage, and package stats by department.' },
  { key: 'assessment_participation', title: 'Assessment Participation Report', desc: 'College assessments with categories, duration, question count, and attempts.' },
  { key: 'experience_contributions', title: 'Interview Experience Contribution Report', desc: 'Student and alumni interview submissions with moderation statuses.' },
];

export function CollegeReportsTab() {
  const { toast } = useToast();
  const [downloadingKey, setDownloadingKey] = useState('');

  const handleDownload = async (reportKey, format) => {
    setDownloadingKey(`${reportKey}-${format}`);
    try {
      await triggerAdminExportDownload(
        `/admin/reports/${reportKey}?format=${format}`,
        `ascendra-${reportKey}.${format}`
      );
      toast({ title: `Exported ${reportKey} (${format.toUpperCase()})`, type: 'success' });
    } catch (err) {
      toast({ title: 'Export failed', description: getApiErrorMessage(err), type: 'error' });
    } finally {
      setDownloadingKey('');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold">College Administrative Reports & Exports</h2>
        <p className="text-xs text-slate-500">
          All exports are strictly scoped to your authorized college and logged in the college AuditLog. Sensitive passwords and tokens are never included.
        </p>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {COLLEGE_REPORTS.map((r) => (
          <Card key={r.key}>
            <CardContent className="p-5 flex flex-col justify-between gap-4 h-full">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-indigo-500" aria-hidden="true" />
                  <h3 className="font-bold text-sm">{r.title}</h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{r.desc}</p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  loading={downloadingKey === `${r.key}-csv`}
                  onClick={() => handleDownload(r.key, 'csv')}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> CSV
                </Button>
                <Button
                  size="sm"
                  loading={downloadingKey === `${r.key}-xlsx`}
                  onClick={() => handleDownload(r.key, 'xlsx')}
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

export function CollegeNotificationsTab() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: async () => {
      const { data: res } = await api.get('/admin/notifications');
      return res.data;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const items = data?.items || [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-indigo-500" aria-hidden="true" />
          Placement Cell Notifications ({data?.unreadCount ?? 0} unread)
        </CardTitle>
        {items.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => markReadMutation.mutate()}>
            Mark all read
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-2.5">
        {items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications yet"
            description="Student registrations, alumni submissions, and placement verification decisions appear here."
          />
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{n.title}</span>
                  {!n.isRead && <Badge variant="amber">New</Badge>}
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-1">{n.message}</p>
              </div>
              <span className="text-[11px] text-slate-400 shrink-0">
                {new Date(n.createdAt).toLocaleString()}
              </span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function CollegeSettingsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: college } = useQuery({
    queryKey: ['admin-college-profile'],
    queryFn: async () => {
      const { data } = await api.get('/admin/college-profile');
      return data.data;
    },
  });

  const [placementCycle, setPlacementCycle] = useState('2026-2027');
  const [allowAlumniPosts, setAllowAlumniPosts] = useState(true);
  const [requireOfficerApproval, setRequireOfficerApproval] = useState(true);

  useEffect(() => {
    if (!college?.settings) return;
    setPlacementCycle(college.settings.placementCycle || '2026-2027');
    setAllowAlumniPosts(college.settings.allowAlumniPosts ?? true);
    setRequireOfficerApproval(college.settings.requireOfficerApproval ?? true);
  }, [college]);

  const saveMutation = useMutation({
    mutationFn: (payload) => api.patch('/admin/college-profile', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-college-profile'] });
      toast({ title: 'College office settings updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-indigo-500" aria-hidden="true" />
          Placement Cell Workflow Settings
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate({
              settings: { placementCycle, allowAlumniPosts, requireOfficerApproval },
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Active Placement Cycle"
            value={placementCycle}
            onChange={(e) => setPlacementCycle(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={allowAlumniPosts}
              onChange={(e) => setAllowAlumniPosts(e.target.checked)}
            />
            Allow alumni to submit interview experiences for review
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={requireOfficerApproval}
              onChange={(e) => setRequireOfficerApproval(e.target.checked)}
            />
            Require officer review before publishing student/alumni submissions
          </label>
          <Button type="submit" loading={saveMutation.isPending}>
            <Save className="h-4 w-4" aria-hidden="true" /> Save Settings
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
