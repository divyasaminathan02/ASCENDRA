import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import {
  Building2,
  ExternalLink,
  FileText,
  GraduationCap,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { api, API_BASE_URL } from '@/api/client';
import { CompanyLogo } from '@/components/brand/CompanyLogo';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
  SkeletonCard,
  Stat,
} from '@/components/ui';

const CHART_COLORS = ['#6366f1', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6', '#f97316'];

function fmtCount(val) {
  return val === null || val === undefined ? 'Not Available' : val.toLocaleString();
}

function fmtPackage(val, unit = 'LPA') {
  return val === null || val === undefined ? 'Not Available' : `₹${val} ${unit}`;
}

function fmtRecordCompensation(pkg) {
  if (!pkg || pkg.compensationType === 'unspecified') return 'Not Available';
  const cur = pkg.currency === 'USD' ? '$' : '₹';
  if (pkg.compensationType === 'monthly_stipend' || pkg.internshipStipend != null) {
    const stip = pkg.internshipStipend ?? pkg.monthlySalary;
    return stip != null ? `${cur}${stip.toLocaleString()} / month (Stipend)` : 'Not Available';
  }
  if (pkg.compensationType === 'monthly_salary' && pkg.monthlySalary != null) {
    return `${cur}${pkg.monthlySalary.toLocaleString()} / month`;
  }
  if (pkg.minCtc != null && pkg.maxCtc != null) {
    return pkg.minCtc === pkg.maxCtc
      ? `${cur}${pkg.minCtc} ${pkg.unitLabel || 'LPA'}`
      : `${cur}${pkg.minCtc} – ${pkg.maxCtc} ${pkg.unitLabel || 'LPA'}`;
  }
  if (pkg.maxCtc != null || pkg.minCtc != null) {
    return `${cur}${pkg.maxCtc ?? pkg.minCtc} ${pkg.unitLabel || 'LPA'}`;
  }
  return 'Not Available';
}

function classificationBadge(classification, verificationStatus) {
  if (classification === 'officially_verified' || verificationStatus === 'VERIFIED') {
    return { variant: 'success', label: 'Officially Verified' };
  }
  if (classification === 'community_contributed') {
    return { variant: 'amber', label: 'Community Contributed' };
  }
  if (classification === 'source_imported') {
    return { variant: 'primary', label: 'Source Imported' };
  }
  if (classification === 'rejected' || verificationStatus === 'REJECTED') {
    return { variant: 'danger', label: 'Rejected' };
  }
  return { variant: 'neutral', label: verificationStatus || 'Pending Review' };
}

export function CollegePlacementIntelligence({ collegeId }) {
  const [selectedYear, setSelectedYear] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['college-placement-intel', collegeId, selectedYear, deptFilter, typeFilter, search],
    queryFn: async () => {
      const { data: res } = await api.get(`/placements/college/${collegeId}`, {
        params: {
          year: selectedYear || undefined,
          department: deptFilter !== 'all' ? deptFilter : undefined,
          recruitmentType: typeFilter !== 'all' ? typeFilter : undefined,
          search: search || undefined,
          limit: 50,
        },
      });
      return res.data;
    },
    enabled: Boolean(collegeId),
  });

  const availableYears = useMemo(() => data?.availableYears || [], [data?.availableYears]);
  const effectiveYear = selectedYear || (data?.selectedYear ? String(data.selectedYear) : '');
  const overview = data?.overview || null;
  const companyRecords = useMemo(() => data?.companyRecords || [], [data?.companyRecords]);
  const departmentStats = useMemo(() => data?.departmentStats || [], [data?.departmentStats]);
  const trends = data?.trends || {};

  if (isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        title="Could not load placement intelligence"
        description="Please retry loading campus placement data."
        actionLabel="Retry"
        onAction={() => refetch()}
      />
    );
  }

  if (data.isDemoExcluded) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Demo Data Excluded from Placement Intelligence"
        description="Sample development institutions never present demo placement records as genuine college placement statistics."
      />
    );
  }

  if (availableYears.length === 0 && companyRecords.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title="Placement information is not available yet."
        description="This institution has not published verified annual placement reports or company-wise selection records on ASCENDRA yet."
      />
    );
  }

  const baseApi = API_BASE_URL.replace(/\/$/, '');

  return (
    <div className="space-y-6">
      {/* Year Selector & Academic Scope Header */}
      <Card>
        <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Officially Verified Cycle Data
              </Badge>
              {overview?.academicYear && (
                <Badge variant="amber">Academic Year: {overview.academicYear}</Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Statistics are strictly scoped to one academic year at a time and never combined across cycles. Missing official values display as Not Available.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {availableYears.length > 0 && (
              <div className="w-48">
                <Select
                  label="Select Academic Year"
                  aria-label="Select Academic Year"
                  value={effectiveYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  options={availableYears.map((y) => ({
                    value: String(y.year),
                    label: `${y.academicYear} (${y.recordsCount} records)`,
                  }))}
                />
              </div>
            )}
            {overview?.sourceUrl && (
              <a
                href={overview.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4"
              >
                <Button size="sm" variant="outline">
                  Official Report Source <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </a>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Section A: Placement Overview */}
      {overview && (
        <div className="space-y-3">
          <h2 className="text-base font-extrabold tracking-tight">
            Placement Overview ({overview.academicYear})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <Stat label="Students Placed" value={fmtCount(overview.totalStudentsPlaced)} />
            <Stat label="Total Offers" value={fmtCount(overview.totalOffers)} />
            <Stat label="Companies Recruited" value={fmtCount(overview.totalCompaniesRecruited)} />
            <Stat label="Highest Package" value={fmtPackage(overview.highestPackageLpa)} />
            <Stat label="Average Package" value={fmtPackage(overview.averagePackageLpa)} />
            <Stat label="Median Package" value={fmtPackage(overview.medianPackageLpa)} />
            <Stat
              label="Placement %"
              value={overview.placementPercentage != null ? `${overview.placementPercentage}%` : 'Not Available'}
            />
          </div>
        </div>
      )}

      {/* Section B: Year-Wise Placement Statistics Cards */}
      {availableYears.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Year-Wise Placement Statistics</CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(trends.yearlyTrends || []).map((yt) => (
              <button
                key={yt.year}
                type="button"
                onClick={() => setSelectedYear(String(yt.year))}
                className={`text-left rounded-2xl border p-4 transition-colors ${
                  String(yt.year) === String(effectiveYear)
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="amber">{yt.academicYear}</Badge>
                  <span className="text-[11px] text-slate-500">{yt.recordsCount} company records</span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                  <div>
                    <p className="text-slate-500">Placed / Companies</p>
                    <p className="font-bold">
                      {fmtCount(yt.studentsPlaced)} / {fmtCount(yt.companiesCount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Avg / Highest CTC</p>
                    <p className="font-bold">
                      {yt.averagePackageLpa != null ? `₹${yt.averagePackageLpa} LPA` : 'Not Available'}
                      {yt.highestPackageLpa != null ? ` / ₹${yt.highestPackageLpa}` : ''}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Section C: Company-Wise Recruitment */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle>
              Company-Wise Recruitment ({data.companyRecordsTotal ?? companyRecords.length})
            </CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any verified employer to inspect full company intelligence across campuses.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="w-52">
              <Input
                aria-label="Search company or role"
                placeholder="Search company or role..."
                leftIcon={Search}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="w-44">
              <Select
                aria-label="Filter by department"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Departments' },
                  ...departmentStats.map((d) => ({ value: d.department, label: d.department })),
                ]}
              />
            </div>
            <div className="w-40">
              <Select
                aria-label="Filter by recruitment type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Drive Types' },
                  { value: 'on_campus', label: 'On-Campus' },
                  { value: 'off_campus', label: 'Off-Campus' },
                  { value: 'internship', label: 'Internship' },
                  { value: 'pool_campus', label: 'Pool Campus' },
                ]}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {companyRecords.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No matching recruitment records"
              description="Try clearing your department or recruitment type filters, or select another academic year."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[11px]">
                    <th className="py-2.5 pr-4">Company</th>
                    <th className="py-2.5 pr-4">Role(s) & Department</th>
                    <th className="py-2.5 pr-4">Package / Stipend</th>
                    <th className="py-2.5 pr-4">Selected / Placed</th>
                    <th className="py-2.5 pr-4">Drive Type</th>
                    <th className="py-2.5">Status & Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {companyRecords.map((rec) => {
                    const clsBadge = classificationBadge(rec.dataClassification, rec.verificationStatus);
                    const roleTitles = (rec.roles || []).map((r) => r.title).filter(Boolean);
                    const branches = rec.eligibleDepartments || rec.eligibleBranches || [];
                    const evidenceHref = rec.sourceDocument?.hasUploadedFile
                      ? `${baseApi}/placements/evidence/${rec.sourceDocument.id}`
                      : rec.sourceUrl || rec.sourceDocument?.sourceUrl || '';

                    return (
                      <tr key={rec.id} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="py-3 pr-4">
                          {rec.company ? (
                            <Link
                              to={`/companies/${rec.company.slug || rec.company.id}`}
                              className="flex items-center gap-2.5 group"
                            >
                              <CompanyLogo company={rec.company} size="sm" />
                              <div>
                                <p className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                                  {rec.company.name}
                                </p>
                                <p className="text-[11px] text-slate-500">{rec.academicYear || rec.recruitmentYear}</p>
                              </div>
                            </Link>
                          ) : (
                            <span className="font-semibold">Company</span>
                          )}
                        </td>
                        <td className="py-3 pr-4 max-w-[240px]">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {roleTitles.length ? roleTitles.join(', ') : 'Not Available'}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {rec.department || (branches.length ? branches.join(', ') : 'All Eligible / Not Specified')}
                          </p>
                        </td>
                        <td className="py-3 pr-4 font-semibold text-indigo-600 dark:text-indigo-400">
                          {fmtRecordCompensation(rec.packageSummary)}
                        </td>
                        <td className="py-3 pr-4">
                          <p>
                            Selected:{' '}
                            <span className="font-bold">{fmtCount(rec.studentsSelected)}</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Placed: {fmtCount(rec.studentsPlaced)} &bull; Offers: {fmtCount(rec.offersIssued)}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant="neutral" className="capitalize">
                            {(rec.recruitmentType || 'on_campus').replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="py-3 space-y-1">
                          <Badge variant={clsBadge.variant}>{clsBadge.label}</Badge>
                          {evidenceHref && (
                            <div>
                              <a
                                href={evidenceHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
                              >
                                <FileText className="h-3 w-3" aria-hidden="true" />
                                Evidence
                              </a>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section D: Department-Wise Placements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-indigo-500" aria-hidden="true" />
            Department-Wise Placements ({overview?.academicYear || 'Current Selection'})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {departmentStats.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Not Available — Department-wise placement breakdowns have not been published for this academic year yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[11px]">
                    <th className="py-2.5 pr-4">Department</th>
                    <th className="py-2.5 pr-4">Eligible</th>
                    <th className="py-2.5 pr-4">Students Placed</th>
                    <th className="py-2.5 pr-4">Placement %</th>
                    <th className="py-2.5 pr-4">Recruiting Companies</th>
                    <th className="py-2.5 pr-4">Highest CTC</th>
                    <th className="py-2.5">Average CTC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {departmentStats.map((dep) => (
                    <tr key={dep.department}>
                      <td className="py-2.5 pr-4 font-bold">{dep.department}</td>
                      <td className="py-2.5 pr-4">{fmtCount(dep.eligibleStudents)}</td>
                      <td className="py-2.5 pr-4">{fmtCount(dep.studentsPlaced)}</td>
                      <td className="py-2.5 pr-4">
                        {dep.placementPercentage != null ? `${dep.placementPercentage}%` : 'Not Available'}
                      </td>
                      <td className="py-2.5 pr-4">{fmtCount(dep.recruitingCompaniesCount)}</td>
                      <td className="py-2.5 pr-4">{fmtPackage(dep.highestPackageLpa)}</td>
                      <td className="py-2.5">{fmtPackage(dep.averagePackageLpa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section E: Recruitment Trends (only rendered when backed by sufficient real data) */}
      {(trends.hasSufficientDepartmentData || trends.hasSufficientCompanyData || trends.hasSufficientYearlyData) && (
        <div className="grid lg:grid-cols-2 gap-6">
          {trends.hasSufficientDepartmentData && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="h-4 w-4 text-indigo-500" aria-hidden="true" />
                  Department Recruitment Activity ({trends.academicYear})
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Based on {trends.underlyingRecordsCount} verified records ({trends.academicYear})
                </p>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trends.departmentChart}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="recruitingCompaniesCount"
                      name="Recruiting Companies"
                      fill="#6366f1"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {trends.hasSufficientCompanyData && (trends.industryDistribution || []).length >= 2 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Industry-Wise Recruitment Distribution ({trends.academicYear})
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Based on {trends.underlyingRecordsCount} verified company records ({trends.academicYear})
                </p>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={trends.industryDistribution}
                      dataKey="count"
                      nameKey="industry"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={(entry) => `${entry.industry.split('&')[0].trim()} (${entry.count})`}
                    >
                      {trends.industryDistribution.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {import.meta.env.VITE_LOGO_DEV_TOKEN && (
        <p className="text-[11px] text-slate-400 text-center">
          <a
            href="https://logo.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-slate-600 dark:hover:text-slate-200"
          >
            Logos provided by Logo.dev
          </a>
        </p>
      )}
    </div>
  );
}
