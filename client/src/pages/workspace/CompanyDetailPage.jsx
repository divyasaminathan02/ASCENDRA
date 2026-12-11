import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Globe,
  HelpCircle,
  MapPin,
  MessageSquareText,
  ShieldCheck,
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
  Select,
  SkeletonCard,
  Stepper,
  Tabs,
} from '@/components/ui';

const NOT_PUBLISHED = 'Not published by the college.';

function verificationBadgeVariant(status) {
  if (status === 'VERIFIED') return 'success';
  if (status === 'PENDING') return 'amber';
  if (status === 'OUTDATED') return 'warning';
  return 'neutral';
}

function formatMetricCount(value) {
  return value === null || value === undefined ? NOT_PUBLISHED : String(value);
}

function formatPackageBlock(pkg) {
  if (!pkg || pkg.compensationType === 'unspecified') {
    return { headline: NOT_PUBLISHED, details: null };
  }
  const unit = pkg.unitLabel || 'LPA';
  const currency = pkg.currency === 'USD' ? '$' : '₹';

  if (pkg.compensationType === 'monthly_salary' || pkg.compensationType === 'monthly_stipend' || pkg.internshipStipend != null) {
    const monthlyVal = pkg.internshipStipend ?? pkg.monthlySalary;
    const isStipend = pkg.compensationType === 'monthly_stipend' || pkg.internshipStipend != null;
    const monthly =
      monthlyVal != null
        ? `${currency}${monthlyVal.toLocaleString()} / month (${
            isStipend ? 'Internship Stipend' : 'Monthly Salary'
          })`
        : NOT_PUBLISHED;
    return { headline: monthly, details: pkg.notes || null };
  }

  let headline = NOT_PUBLISHED;
  if (pkg.minCtc != null && pkg.maxCtc != null) {
    headline =
      pkg.minCtc === pkg.maxCtc
        ? `${currency}${pkg.minCtc} ${unit} (Annual CTC)`
        : `${currency}${pkg.minCtc} – ${pkg.maxCtc} ${unit} (Annual CTC)`;
  } else if (pkg.maxCtc != null || pkg.minCtc != null) {
    headline = `${currency}${pkg.maxCtc ?? pkg.minCtc} ${unit} (Annual CTC)`;
  }

  const breakdownParts = [];
  if (pkg.fixedPay != null) breakdownParts.push(`Fixed: ${currency}${pkg.fixedPay} ${unit}`);
  if (pkg.variablePay != null) breakdownParts.push(`Variable: ${currency}${pkg.variablePay} ${unit}`);
  if (pkg.monthlySalary != null) {
    breakdownParts.push(`Monthly: ${currency}${pkg.monthlySalary.toLocaleString()}/mo`);
  }
  if (pkg.notes) breakdownParts.push(pkg.notes);

  return {
    headline,
    details: breakdownParts.length ? breakdownParts.join(' • ') : null,
  };
}

export function CompanyDetailPage() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState('college-records');
  const [selectedCollegeId, setSelectedCollegeId] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['company-detail', id],
    queryFn: async () => {
      const { data: res } = await api.get(`/companies/${id}`);
      return res.data;
    },
  });

  const company = data?.company;

  const { data: filteredPlacementIntel } = useQuery({
    queryKey: [
      'company-placements',
      company?.id,
      stateFilter,
      departmentFilter,
      roleFilter,
      typeFilter,
    ],
    queryFn: async () => {
      const { data: res } = await api.get(`/placements/company/${company.id}`, {
        params: {
          state: stateFilter !== 'all' ? stateFilter : undefined,
          department: departmentFilter !== 'all' ? departmentFilter : undefined,
          role: roleFilter !== 'all' ? roleFilter : undefined,
          recruitmentType: typeFilter !== 'all' ? typeFilter : undefined,
        },
      });
      return res.data;
    },
    enabled: Boolean(company?.id),
  });

  const collegeRecords = useMemo(
    () => filteredPlacementIntel?.records ?? data?.collegeRecords ?? [],
    [filteredPlacementIntel?.records, data?.collegeRecords]
  );
  const placementFacets = filteredPlacementIntel?.facets || {
    states: [],
    departments: [],
    roles: [],
    recruitmentTypes: [],
  };
  const groupedQuestions = data?.groupedQuestions || [];
  const experiences = data?.experiences || [];
  const drives = data?.drives || [];

  const uniqueColleges = useMemo(() => {
    const map = new Map();
    for (const rec of collegeRecords) {
      if (rec.college && !map.has(rec.college.id)) {
        map.set(rec.college.id, rec.college);
      }
    }
    return Array.from(map.values());
  }, [collegeRecords]);

  useEffect(() => {
    if (uniqueColleges.length > 0 && !uniqueColleges.some((c) => c.id === selectedCollegeId)) {
      setSelectedCollegeId(uniqueColleges[0].id);
    }
  }, [uniqueColleges, selectedCollegeId]);

  const recordsForSelectedCollege = useMemo(
    () =>
      collegeRecords
        .filter((r) => r.college?.id === selectedCollegeId)
        .sort((a, b) => b.recruitmentYear - a.recruitmentYear),
    [collegeRecords, selectedCollegeId]
  );

  useEffect(() => {
    if (
      recordsForSelectedCollege.length > 0 &&
      !recordsForSelectedCollege.some((r) => String(r.recruitmentYear) === String(selectedYear))
    ) {
      setSelectedYear(String(recordsForSelectedCollege[0].recruitmentYear));
    }
  }, [recordsForSelectedCollege, selectedYear]);

  const selectedRecord = useMemo(
    () =>
      recordsForSelectedCollege.find((r) => String(r.recruitmentYear) === String(selectedYear)) ||
      recordsForSelectedCollege[0] ||
      null,
    [recordsForSelectedCollege, selectedYear]
  );

  if (isLoading) return <SkeletonCard />;
  if (isError || !company) {
    return (
      <EmptyState
        icon={Building2}
        title="Could not load company profile"
        actionLabel="Retry"
        onAction={() => refetch()}
      />
    );
  }

  const verifiedCount = company.verifiedCollegesCount ?? 0;
  const availableYearsText =
    (company.availableYears || []).length > 0 ? company.availableYears.join(', ') : NOT_PUBLISHED;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/companies"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Company Directory
          </Link>

          <div className="flex items-start gap-4 pt-1">
            <CompanyLogo company={company} size="lg" />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {company.name}
                </h1>
                <Badge variant={verifiedCount > 0 ? 'success' : 'neutral'}>
                  {verifiedCount} {verifiedCount === 1 ? 'college' : 'colleges'} verified
                </Badge>
                {company.dataClassification === 'officially_verified' ||
                company.verificationStatus === 'VERIFIED' ? (
                  <Badge variant="success">Officially Verified</Badge>
                ) : company.dataClassification === 'source_imported' ? (
                  <Badge variant="primary">Source Imported</Badge>
                ) : company.dataClassification === 'admin_added' ? (
                  <Badge variant="neutral">Admin Added</Badge>
                ) : null}
                {company.isSample && <Badge variant="amber">Demo Data</Badge>}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{company.primaryCategory || company.industry}</span>
                {company.headquarters && (
                  <>
                    <span>&bull;</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {company.headquarters}
                    </span>
                  </>
                )}
                <span>&bull;</span>
                <span>Verified Years: {availableYearsText}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {company.website && (
            <a href={company.website} target="_blank" rel="noopener noreferrer">
              <Button variant="outline">
                <Globe className="h-4 w-4" aria-hidden="true" />
                Official Website
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </a>
          )}
          {company.careersUrl && (
            <a href={company.careersUrl} target="_blank" rel="noopener noreferrer">
              <Button variant="outline">
                Careers Page
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </a>
          )}
          <Link to="/study-plan">
            <Button>Create Prep Plan</Button>
          </Link>
        </div>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: 'college-records',
            label: `College-Wise Records (${uniqueColleges.length})`,
          },
          { id: 'overview', label: 'Company Overview' },
          { id: 'questions', label: `Likely Questions (${groupedQuestions.length})` },
          { id: 'experiences', label: `Experiences (${experiences.length})` },
          { id: 'drives', label: `My College Drives (${drives.length})` },
        ]}
      />

      {activeTab === 'college-records' && (
        <div className="space-y-5">
          {collegeRecords.length === 0 &&
          stateFilter === 'all' &&
          departmentFilter === 'all' &&
          roleFilter === 'all' &&
          typeFilter === 'all' ? (
            <EmptyState
              icon={FileCheck2}
              title="Placement information is not available yet."
              description={`ASCENDRA has not published verified college recruitment records for ${company.name} yet. Authorized college placement officers can add verified records directly from official campus placement portals.`}
            />
          ) : (
            <>
              {/* State, Department, Role & Recruitment Type Filters */}
              <Card>
                <CardContent className="p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Select
                    label="Filter by State"
                    aria-label="Filter by State"
                    value={stateFilter}
                    onChange={(e) => setStateFilter(e.target.value)}
                    options={[
                      { value: 'all', label: 'All States' },
                      ...(placementFacets.states || []).map((st) => ({ value: st, label: st })),
                    ]}
                  />
                  <Select
                    label="Filter by Department"
                    aria-label="Filter by Department"
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    options={[
                      { value: 'all', label: 'All Departments' },
                      ...(placementFacets.departments || []).map((d) => ({ value: d, label: d })),
                    ]}
                  />
                  <Select
                    label="Filter by Role"
                    aria-label="Filter by Role"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    options={[
                      { value: 'all', label: 'All Roles' },
                      ...(placementFacets.roles || []).map((r) => ({ value: r, label: r })),
                    ]}
                  />
                  <Select
                    label="Recruitment Type"
                    aria-label="Recruitment Type"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    options={[
                      { value: 'all', label: 'All Recruitment Types' },
                      { value: 'on_campus', label: 'On-Campus' },
                      { value: 'off_campus', label: 'Off-Campus' },
                      { value: 'internship', label: 'Internship' },
                      { value: 'pool_campus', label: 'Pool Campus' },
                    ]}
                  />
                </CardContent>
              </Card>

              {collegeRecords.length === 0 ? (
                <EmptyState
                  icon={FileCheck2}
                  title="No records match your filters"
                  description="Try clearing your State, Department, Role, or Recruitment Type filter."
                  actionLabel="Clear Filters"
                  onAction={() => {
                    setStateFilter('all');
                    setDepartmentFilter('all');
                    setRoleFilter('all');
                    setTypeFilter('all');
                  }}
                />
              ) : (
                <>
                  {/* College & Year Selectors */}
                  <Card>
                    <CardContent className="p-5 grid md:grid-cols-3 gap-4 items-end">
                      <div className="md:col-span-2">
                        <Select
                          label="Select College"
                          aria-label="Select College"
                          value={selectedCollegeId}
                          onChange={(e) => setSelectedCollegeId(e.target.value)}
                          options={uniqueColleges.map((col) => ({
                            value: col.id,
                            label: `${col.name} (${col.location})`,
                          }))}
                        />
                      </div>
                      <Select
                        label="Recruitment Year"
                        aria-label="Recruitment Year"
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(e.target.value)}
                        options={recordsForSelectedCollege.map((rec) => ({
                          value: String(rec.recruitmentYear),
                          label: `${rec.recruitmentYear} (${rec.academicYear})`,
                        }))}
                      />
                    </CardContent>
                  </Card>

              {selectedRecord && (
                <div className="space-y-5">
                  {/* College Header + Verification & Source Traceability */}
                  <Card>
                    <CardContent className="p-6 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/colleges/${selectedRecord.college.id}`}
                              className="text-lg font-extrabold text-indigo-700 dark:text-indigo-300 hover:underline"
                            >
                              {selectedRecord.college.name}
                            </Link>
                            <Badge variant={verificationBadgeVariant(selectedRecord.verificationStatus)}>
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              {selectedRecord.verificationStatus}
                            </Badge>
                            <Badge variant="neutral" className="capitalize">
                              {(selectedRecord.recruitmentType || 'on_campus').replace(/_/g, ' ')}
                            </Badge>
                            {selectedRecord.dataClassification && (
                              <Badge variant="primary" className="capitalize">
                                {selectedRecord.dataClassification.replace(/_/g, ' ')}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {selectedRecord.college.location} &bull; Academic Year:{' '}
                            {selectedRecord.academicYear} (Recruitment Year {selectedRecord.recruitmentYear})
                          </p>
                          {selectedRecord.college.website && (
                            <a
                              href={selectedRecord.college.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline pt-1"
                            >
                              Official College Website: {selectedRecord.college.website}
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>

                        {(selectedRecord.sourceUrl ||
                          selectedRecord.sourceDocument?.sourceUrl ||
                          selectedRecord.sourceDocument?.hasUploadedFile) && (
                          <a
                            href={
                              selectedRecord.sourceDocument?.hasUploadedFile
                                ? `${API_BASE_URL.replace(/\/$/, '')}/placements/evidence/${selectedRecord.sourceDocument.id}`
                                : selectedRecord.sourceUrl || selectedRecord.sourceDocument?.sourceUrl
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button size="sm" variant="outline">
                              {selectedRecord.sourceDocument?.hasUploadedFile
                                ? 'View Official Evidence File'
                                : 'Open Official Source'}
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </a>
                        )}
                      </div>

                      {/* Official Source Traceability Strip */}
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 text-xs space-y-1.5">
                        <p className="font-semibold text-slate-700 dark:text-slate-200">
                          Source:{' '}
                          {selectedRecord.sourceDocument?.title ||
                            selectedRecord.sourceName ||
                            NOT_PUBLISHED}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400">
                          <span>
                            Publication Date:{' '}
                            {selectedRecord.sourcePublicationDate ||
                            selectedRecord.sourceDocument?.publicationDate
                              ? new Date(
                                  selectedRecord.sourcePublicationDate ||
                                    selectedRecord.sourceDocument?.publicationDate
                                ).toLocaleDateString()
                              : NOT_PUBLISHED}
                          </span>
                          <span>
                            Last Verified:{' '}
                            {selectedRecord.lastVerifiedAt
                              ? new Date(selectedRecord.lastVerifiedAt).toLocaleDateString()
                              : 'Not verified yet'}
                          </span>
                        </div>
                        {selectedRecord.verificationNotes && (
                          <p className="text-slate-600 dark:text-slate-400">
                            {selectedRecord.verificationNotes}
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Distinct Recruitment Fact Metrics */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Participation & Selection Facts</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                          <p className="text-[11px] font-semibold text-slate-500">Recruiter Listed</p>
                          <p className="text-sm font-bold mt-1">
                            {selectedRecord.recruiterListed ? 'Confirmed' : NOT_PUBLISHED}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                          <p className="text-[11px] font-semibold text-slate-500">
                            Campus Drive Confirmed
                          </p>
                          <p className="text-sm font-bold mt-1">
                            {selectedRecord.campusDriveConfirmed ? 'Confirmed' : NOT_PUBLISHED}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                          <p className="text-[11px] font-semibold text-slate-500">Students Eligible</p>
                          <p className="text-sm font-bold mt-1">
                            {formatMetricCount(selectedRecord.studentsEligible)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                          <p className="text-[11px] font-semibold text-slate-500">
                            Students Registered
                          </p>
                          <p className="text-sm font-bold mt-1">
                            {formatMetricCount(selectedRecord.studentsRegistered)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                          <p className="text-[11px] font-semibold text-slate-500">Students Appeared</p>
                          <p className="text-sm font-bold mt-1">
                            {formatMetricCount(selectedRecord.studentsAppeared)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                          <p className="text-[11px] font-semibold text-slate-500">
                            Students Shortlisted
                          </p>
                          <p className="text-sm font-bold mt-1">
                            {formatMetricCount(selectedRecord.studentsShortlisted)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                          <p className="text-[11px] font-semibold text-slate-500">Students Selected</p>
                          <p className="text-sm font-bold mt-1">
                            {formatMetricCount(selectedRecord.studentsSelected)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                          <p className="text-[11px] font-semibold text-slate-500">Students Placed</p>
                          <p className="text-sm font-bold mt-1">
                            {formatMetricCount(selectedRecord.studentsPlaced)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                          <p className="text-[11px] font-semibold text-slate-500">Offers Issued</p>
                          <p className="text-sm font-bold mt-1">
                            {formatMetricCount(selectedRecord.offersIssued)}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Roles & Compensation + Eligibility */}
                  <div className="grid lg:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Job Roles & Package Details</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900 p-4">
                          <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                            Record Summary Compensation ({selectedRecord.recruitmentYear})
                          </p>
                          {(() => {
                            const pkg = formatPackageBlock(selectedRecord.packageSummary);
                            return (
                              <>
                                <p className="text-base font-extrabold mt-1">{pkg.headline}</p>
                                {pkg.details && (
                                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                                    {pkg.details}
                                  </p>
                                )}
                              </>
                            );
                          })()}
                        </div>

                        {(selectedRecord.roles || []).length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Role-wise breakdown: {NOT_PUBLISHED}
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {selectedRecord.roles.map((r, idx) => {
                              const rolePkg = formatPackageBlock(r.packageDetails);
                              return (
                                <div
                                  key={r._id || idx}
                                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-bold">{r.title}</p>
                                    {r.workMode && r.workMode !== 'unspecified' && (
                                      <Badge variant="neutral" className="capitalize">
                                        {r.workMode}
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                    Compensation: {rolePkg.headline}
                                  </p>
                                  {rolePkg.details && (
                                    <p className="text-[11px] text-slate-500">{rolePkg.details}</p>
                                  )}
                                  {r.offersForRole != null && (
                                    <p className="text-[11px] text-slate-500">
                                      Offers for role: {r.offersForRole}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle>Eligibility & Branch Criteria</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase">
                            Eligible Branches
                          </p>
                          {(selectedRecord.eligibleBranches || []).length > 0 ? (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {selectedRecord.eligibleBranches.map((b) => (
                                <Badge key={b} variant="primary">
                                  {b}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm text-slate-500 mt-1">{NOT_PUBLISHED}</p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                            <p className="text-[11px] font-semibold text-slate-500">Minimum CGPA</p>
                            <p className="font-bold mt-0.5">
                              {selectedRecord.eligibility?.minCgpa ?? NOT_PUBLISHED}
                            </p>
                          </div>
                          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                            <p className="text-[11px] font-semibold text-slate-500">
                              Backlog Criteria
                            </p>
                            <p className="font-bold mt-0.5">
                              {selectedRecord.eligibility?.backlogPolicy ||
                                (selectedRecord.eligibility?.maxBacklogs != null
                                  ? `Max ${selectedRecord.eligibility.maxBacklogs} active backlogs`
                                  : NOT_PUBLISHED)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                            <p className="text-[11px] font-semibold text-slate-500">
                              Graduation Year(s)
                            </p>
                            <p className="font-bold mt-0.5">
                              {(selectedRecord.eligibility?.graduationYears || []).length > 0
                                ? selectedRecord.eligibility.graduationYears.join(', ')
                                : String(selectedRecord.recruitmentYear)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                            <p className="text-[11px] font-semibold text-slate-500">
                              Required Skills
                            </p>
                            <p className="font-bold mt-0.5">
                              {(selectedRecord.eligibility?.requiredSkills || []).length > 0
                                ? selectedRecord.eligibility.requiredSkills.join(', ')
                                : NOT_PUBLISHED}
                            </p>
                          </div>
                        </div>

                        {selectedRecord.eligibility?.otherConditions && (
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            Additional conditions: {selectedRecord.eligibility.otherConditions}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  {/* Recruitment Rounds in Exact Documented Order */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Selection Process & Recruitment Rounds</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {(selectedRecord.rounds || []).length === 0 ? (
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          Documented recruitment round sequence: {NOT_PUBLISHED}
                        </p>
                      ) : (
                        <Stepper
                          currentStep={0}
                          steps={[...selectedRecord.rounds]
                            .sort((a, b) => a.order - b.order)
                            .map((r) => ({
                              title: `${r.order}. ${r.name}`,
                              description: [
                                r.roundType?.replace(/_/g, ' ').toUpperCase(),
                                r.durationMinutes ? `${r.durationMinutes} mins` : null,
                                r.mode && r.mode !== 'unspecified' ? r.mode : null,
                                r.description || null,
                              ]
                                .filter(Boolean)
                                .join(' • '),
                            }))}
                        />
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
              </>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Company Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {company.detailedDescription || company.shortDescription || company.description || 'Not Available'}
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1">
                  <p className="text-xs font-semibold text-slate-500">Industry & Classification</p>
                  <p className="text-sm font-bold">{company.industry || company.primaryCategory || 'Not Available'}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(company.categories?.length ? company.categories : [company.industry]).filter(Boolean).map((cat) => (
                      <Badge key={cat} variant="primary">
                        {cat}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-500">Headquarters & Official Links</p>
                  <p className="text-sm font-bold">
                    {company.headquarters || company.country || 'Not Available'}
                  </p>
                  <div className="flex flex-wrap gap-3 text-xs pt-1">
                    {company.website && (
                      <a
                        href={company.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        Website
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                    {company.careersUrl && (
                      <a
                        href={company.careersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        Careers
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                    {company.linkedinUrl && (
                      <a
                        href={company.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        LinkedIn
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                  <p className="text-xs font-semibold text-slate-500">Common Technical Skills</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {(company.requiredSkills || []).length > 0 ? (
                      company.requiredSkills.map((s) => (
                        <Badge key={s} variant="neutral">
                          {s}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">Not Available</span>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Company Source Information</CardTitle>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                <p className="font-semibold text-slate-500">Data Source</p>
                <p className="font-bold mt-1 text-slate-900 dark:text-slate-100">
                  {company.sourceProvider || company.source || 'Not Available'}
                </p>
                {company.sourceRecordId && (
                  <p className="text-[11px] text-slate-400 mt-0.5">Record ID: {company.sourceRecordId}</p>
                )}
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                <p className="font-semibold text-slate-500">Official Source Link</p>
                {company.sourceUrl || company.website ? (
                  <a
                    href={company.sourceUrl || company.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-indigo-600 dark:text-indigo-400 hover:underline mt-1"
                  >
                    Open Source Record
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : (
                  <p className="font-bold mt-1">Not Available</p>
                )}
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                <p className="font-semibold text-slate-500">Last Updated Date</p>
                <p className="font-bold mt-1 text-slate-900 dark:text-slate-100">
                  {company.lastUpdated
                    ? new Date(company.lastUpdated).toLocaleDateString()
                    : 'Not Available'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                <p className="font-semibold text-slate-500">Verification Status</p>
                <p className="font-bold mt-1 text-slate-900 dark:text-slate-100">
                  {company.verificationStatus || 'UNVERIFIED'} (
                  {(company.dataClassification || 'admin_added').replace(/_/g, ' ')})
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'questions' && (
        <div className="space-y-4">
          {groupedQuestions.length === 0 ? (
            <EmptyState
              icon={HelpCircle}
              title="No campus questions reported yet"
              description="Questions reported by students and alumni for your college will appear grouped by round and topic."
            />
          ) : (
            groupedQuestions.map((group) => (
              <Card key={group.roundType}>
                <CardHeader>
                  <CardTitle className="capitalize">{group.roundType} Round</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {group.topics.map((topicBlock) => (
                    <div key={topicBlock.topic} className="space-y-2">
                      <Badge variant="primary" className="uppercase">
                        {topicBlock.topic.replace('_', ' ')}
                      </Badge>
                      <div className="grid sm:grid-cols-2 gap-3">
                        {topicBlock.questions.map((q) => (
                          <div
                            key={q.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-bold">{q.title}</p>
                              <Badge
                                variant={
                                  q.difficulty === 'hard'
                                    ? 'danger'
                                    : q.difficulty === 'medium'
                                      ? 'amber'
                                      : 'success'
                                }
                              >
                                {q.difficulty}
                              </Badge>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400">{q.prompt}</p>
                            <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                              Reported by {q.reportedCount} students
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'experiences' && (
        <div className="space-y-3">
          {experiences.length === 0 ? (
            <EmptyState
              icon={MessageSquareText}
              title="No approved stories for this company yet"
              description="Check the Interview Experiences page or submit your own story!"
            />
          ) : (
            experiences.map((exp) => (
              <Card key={exp.id}>
                <CardContent className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{exp.role}</Badge>
                    <Badge variant="neutral">{exp.year}</Badge>
                    {exp.isVerifiedAlumni && (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Verified alumni
                      </Badge>
                    )}
                    {exp.isSample && <Badge variant="amber">Sample data</Badge>}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{exp.tips}</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'drives' && (
        <div className="space-y-3">
          {drives.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No active campus drives in your college"
              description="Active campus placement drives posted by your college placement cell appear here."
            />
          ) : (
            drives.map((d) => (
              <Card key={d.id}>
                <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-sm">{d.title}</p>
                    <p className="text-xs text-slate-500">
                      {d.role} &bull; {d.packageLpa} LPA &bull; {d.location}
                    </p>
                  </div>
                  <Link to="/drives">
                    <Button size="sm" variant="outline">
                      Open Drive Tracker
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
