import {
  Activity,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  ClipboardCheck,
  GraduationCap,
  PieChart as PieChartIcon,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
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
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  SkeletonCard,
  Stat,
} from '@/components/ui';

const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#0ea5e9'];

export function CollegeOverviewTab({
  overview,
  analytics,
  loadingOverview,
  resolvedTheme,
  onSwitchTab,
}) {
  if (loadingOverview || !overview) {
    return <SkeletonCard />;
  }

  const gridStroke = resolvedTheme === 'dark' ? '#334155' : '#e2e8f0';
  const regTrends = analytics?.registrationTrends || [];
  const deptDist = analytics?.departmentDistribution || [];
  const yearlyPlacements = analytics?.yearlyPlacements || [];
  const companyDist = analytics?.companyDistribution || [];
  const verificationBreakdown = analytics?.verificationBreakdown || [];
  const recentActivity = overview?.recentActivity || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Stat
          label="Total Registered"
          value={overview.totalRegisteredStudents ?? 0}
          icon={Users}
        />
        <Stat
          label="Current Students"
          value={overview.currentStudentsCount ?? overview.studentsCount ?? 0}
          icon={GraduationCap}
        />
        <Stat label="Alumni" value={overview.alumniCount ?? 0} icon={Award} />
        <Stat
          label="Incoming Interested"
          value={overview.incomingInterestedCount ?? 0}
          icon={TrendingUp}
        />
        <Stat
          label="Placement Records"
          value={overview.placementRecordsCount ?? 0}
          icon={Briefcase}
        />
        <Stat
          label="Recruiting Companies"
          value={overview.recruitingCompaniesCount ?? 0}
          icon={Building2}
        />
        <Stat
          label="Students Placed"
          value={
            overview.totalStudentsPlaced !== null && overview.totalStudentsPlaced !== undefined
              ? overview.totalStudentsPlaced
              : 'Not Published'
          }
          icon={Award}
        />
        <Stat
          label="Pending Placements"
          value={overview.pendingPlacementsCount ?? 0}
          icon={ShieldAlert}
        />
        <Stat
          label="Pending Experiences"
          value={overview.pendingExperiencesCount ?? 0}
          icon={Activity}
        />
        <Stat
          label="Upcoming Assessments"
          value={overview.upcomingAssessmentsCount ?? 0}
          icon={ClipboardCheck}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => onSwitchTab('students')}>
          Manage Students
        </Button>
        <Button size="sm" variant="outline" onClick={() => onSwitchTab('alumni')}>
          Manage Alumni
        </Button>
        <Button size="sm" variant="outline" onClick={() => onSwitchTab('placement-records')}>
          Placement Records ({overview.verifiedPlacementsCount ?? 0} verified)
        </Button>
        <Button size="sm" variant="outline" onClick={() => onSwitchTab('moderation')}>
          Moderate Experiences ({overview.pendingExperiencesCount ?? 0} pending)
        </Button>
        <Button size="sm" variant="outline" onClick={() => onSwitchTab('reports')}>
          Export Reports (CSV / XLSX)
        </Button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-indigo-500" aria-hidden="true" />
              Student & Alumni Registrations Over Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            {regTrends.length === 0 ? (
              <EmptyState title="No registration trend data yet" description="Registrations for this college will appear monthly here." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={regTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="students" name="Students" stroke="#6366f1" strokeWidth={2} />
                    <Line type="monotone" dataKey="alumni" name="Alumni" stroke="#10b981" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-indigo-500" aria-hidden="true" />
              Department-Wise Student Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {deptDist.length === 0 ? (
              <EmptyState title="No department student records yet" description="Active current students grouped by department appear here." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptDist}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Students" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-4 w-4 text-amber-500" aria-hidden="true" />
              Year-Wise Placement Statistics
            </CardTitle>
          </CardHeader>
          <CardContent>
            {yearlyPlacements.length === 0 ? (
              <EmptyState title="No yearly placement statistics yet" description="Add verified placement records or annual college stats to view trends." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={yearlyPlacements}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="academicYear" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="studentsPlaced" name="Students Placed" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="companiesCount" name="Companies" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PieChartIcon className="h-4 w-4 text-indigo-500" aria-hidden="true" />
              Company Recruitment Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {companyDist.length === 0 ? (
              <EmptyState title="No recruiting company records yet" description="Verified company recruitment records by industry appear here." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={companyDist}
                      dataKey="count"
                      nameKey="industry"
                      cx="50%"
                      cy="50%"
                      outerRadius={82}
                      label={({ industry, count }) => `${industry} (${count})`}
                    >
                      {companyDist.map((entry, idx) => (
                        <Cell key={entry.industry || idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Placement Record Verification Status</CardTitle>
          </CardHeader>
          <CardContent>
            {verificationBreakdown.length === 0 ? (
              <EmptyState title="No placement verification statuses yet" description="Submitted placement records appear grouped by verification status." />
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={verificationBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Records" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-indigo-500" aria-hidden="true" />
              Recent College Administrative Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-64 overflow-y-auto">
            {recentActivity.length === 0 ? (
              <EmptyState title="No recent admin activity" description="Administrative actions for this college appear here automatically." />
            ) : (
              recentActivity.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold">
                      {act.action} <span className="text-slate-400">({act.resourceType})</span>
                    </p>
                    <p className="text-slate-500">
                      {act.actorName} {act.actorRole ? `• ${act.actorRole}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={act.outcome === 'denied' ? 'danger' : 'neutral'}>
                      {act.outcome || 'success'}
                    </Badge>
                    <span className="text-slate-400">
                      {new Date(act.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
