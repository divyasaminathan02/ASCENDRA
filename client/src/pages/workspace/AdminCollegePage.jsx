import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { AdminReportUploadPanel } from '@/components/placements/AdminReportUploadPanel';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  Pagination,
  Select,
  SkeletonCard,
  Table,
  Tabs,
  useToast,
} from '@/components/ui';
import {
  AdminAssessmentsTab,
  AdminCollegeProfileTab,
  AdminDepartmentsTab,
} from './AdminCollegeTabs';
import { CompanyLogo } from '@/components/brand/CompanyLogo';
import { CollegeOverviewTab } from '@/components/admin/CollegeOverviewTab';
import { CollegeStudentsTab, CollegeAlumniTab } from '@/components/admin/CollegeStudentsAlumniTab';
import {
  CollegeNotificationsTab,
  CollegeReportsTab,
  CollegeSettingsTab,
} from '@/components/admin/CollegeReportsAndSettingsTab';

export function AdminCollegePage() {
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'overview';
  const setTab = (next) => {
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });
  };
  const [usersPage, setUsersPage] = useState(1);
  const [modPage, setModPage] = useState(1);
  const [modStatus, setModStatus] = useState('pending');
  const [auditPage, setAuditPage] = useState(1);
  const [qPage, setQPage] = useState(1);
  const [recordPage, setRecordPage] = useState(1);
  const [companyPickerSearch, setCompanyPickerSearch] = useState('');
  const [recordForm, setRecordForm] = useState({
    companyId: '',
    recruitmentYear: '2025',
    academicYear: '2024-2025',
    recruitmentType: 'on_campus',
    branchesText: '',
    studentsEligible: '',
    studentsAppeared: '',
    studentsSelected: '',
    offersIssued: '',
    studentsPlaced: '',
    minCgpa: '',
    backlogPolicy: '',
    roleTitle: '',
    minCtc: '',
    maxCtc: '',
    internshipStipend: '',
    roundsText: 'Online Assessment | Technical Interview | HR Interview',
    sourceName: '',
    sourceUrl: '',
    verificationStatus: 'VERIFIED',
  });

  const [companyForm, setCompanyForm] = useState({
    name: '',
    industry: 'Technology',
    tier: 'dream',
    averagePackageLpa: '12',
    rolesText: 'Software Engineer',
    skillsText: 'React, Node.js',
  });

  const [questionForm, setQuestionForm] = useState({
    title: '',
    prompt: '',
    category: 'dsa',
    dsaTopic: 'arrays',
    difficulty: 'medium',
    roundType: 'coding',
  });

  const [csvEntity, setCsvEntity] = useState('companies');
  const [csvText, setCsvText] = useState(
    'name,industry,tier,visitingStatus,averagePackageLpa,rolesOffered\nSAMPLE Demo Corp,SaaS,dream,active,14,Software Engineer|Product Analyst'
  );
  const [importResult, setImportResult] = useState(null);

  const [moderateTarget, setModerateTarget] = useState(null);
  const [moderateReason, setModerateReason] = useState('');

  const { data: overview, isLoading: loadingOverview } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: async () => {
      const { data } = await api.get('/admin/overview');
      return data.data;
    },
  });

  const { data: analytics } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => {
      const { data } = await api.get('/admin/analytics');
      return data.data;
    },
  });

  const { data: usersData, isLoading: loadingUsers } = useQuery({
    queryKey: ['admin-users', usersPage],
    queryFn: async () => {
      const { data } = await api.get('/admin/users', { params: { page: usersPage, limit: 10 } });
      return data.data;
    },
  });

  const { data: companiesData } = useQuery({
    queryKey: ['admin-companies-list', companyPickerSearch],
    queryFn: async () => {
      const { data } = await api.get('/companies', {
        params: {
          limit: 50,
          search: companyPickerSearch || undefined,
          sort: 'colleges_desc',
        },
      });
      return data.data;
    },
  });

  const { data: placementRecordsData, isLoading: loadingRecords } = useQuery({
    queryKey: ['admin-placement-records', recordPage],
    queryFn: async () => {
      const { data } = await api.get('/admin/placement-records', {
        params: { page: recordPage, limit: 10 },
      });
      return data.data;
    },
  });

  const { data: questionsData } = useQuery({
    queryKey: ['admin-questions', qPage],
    queryFn: async () => {
      const { data } = await api.get('/admin/questions', { params: { page: qPage, limit: 8 } });
      return data.data;
    },
  });

  const { data: modData } = useQuery({
    queryKey: ['admin-moderation', modPage, modStatus],
    queryFn: async () => {
      const { data } = await api.get('/experiences/moderation/queue', {
        params: { page: modPage, limit: 8, status: modStatus },
      });
      return data.data;
    },
  });

  const { data: auditData } = useQuery({
    queryKey: ['admin-audit', auditPage],
    queryFn: async () => {
      const { data } = await api.get('/admin/audit-logs', { params: { page: auditPage, limit: 12 } });
      return data.data;
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/admin/users/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast({ title: 'User updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const createCompanyMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/companies', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-companies-list'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      setCompanyForm({
        name: '',
        industry: 'Technology',
        tier: 'dream',
        averagePackageLpa: '12',
        rolesText: 'Software Engineer',
        skillsText: 'React, Node.js',
      });
      toast({ title: 'Company added', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deleteCompanyMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/companies/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-companies-list'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast({ title: 'Company removed', type: 'info' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const createQuestionMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/questions', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
      setQuestionForm({
        title: '',
        prompt: '',
        category: 'dsa',
        dsaTopic: 'arrays',
        difficulty: 'medium',
        roundType: 'coding',
      });
      toast({ title: 'Question added', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/questions/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-questions'] }),
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const csvImportMutation = useMutation({
    mutationFn: () => api.post(`/admin/import/${csvEntity}`, { csvText }),
    onSuccess: (res) => {
      setImportResult(res.data.data);
      queryClient.invalidateQueries({ queryKey: ['admin-companies-list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
      toast({
        title: `Imported ${res.data.data.importedCount} row(s)`,
        description:
          res.data.data.failedCount > 0
            ? `${res.data.data.failedCount} row(s) had validation errors.`
            : 'All rows imported cleanly.',
        type: res.data.data.failedCount > 0 ? 'info' : 'success',
      });
    },
    onError: (err) => toast({ title: 'Import failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const moderateMutation = useMutation({
    mutationFn: ({ id, action, reason }) =>
      api.patch(`/experiences/${id}/moderate`, { action, reason }),
    onSuccess: () => {
      setModerateTarget(null);
      setModerateReason('');
      queryClient.invalidateQueries({ queryKey: ['admin-moderation'] });
      queryClient.invalidateQueries({ queryKey: ['experiences'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
      toast({ title: 'Moderation decision recorded', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const createPlacementRecordMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/placements', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-placement-records'] });
      queryClient.invalidateQueries({ queryKey: ['college-placement-intel'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
      setRecordForm((prev) => ({
        ...prev,
        branchesText: '',
        studentsEligible: '',
        studentsAppeared: '',
        studentsSelected: '',
        offersIssued: '',
        studentsPlaced: '',
        minCgpa: '',
        backlogPolicy: '',
        roleTitle: '',
        minCtc: '',
        maxCtc: '',
        internshipStipend: '',
      }));
      toast({ title: 'Placement record saved', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const verifyRecordMutation = useMutation({
    mutationFn: ({ id, verificationStatus }) =>
      api.patch(`/admin/placement-records/${id}/verify`, { verificationStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-placement-records'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
      toast({ title: 'Verification status updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deleteRecordMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/placement-records/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-placement-records'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast({ title: 'Placement record deleted', type: 'info' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const downloadErrorReport = () => {
    if (!importResult?.errorReportCsv) return;
    const blob = new Blob([importResult.errorReportCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ascendra-${csvEntity}-import-errors.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Placement Office Console</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Manage companies, questions, moderation queue, users, and audit logs for {user?.college?.name}.
        </p>
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'students', label: 'Students' },
          { id: 'alumni', label: 'Alumni' },
          { id: 'placement-records', label: 'Placements' },
          { id: 'catalog', label: 'Companies & Questions' },
          { id: 'assessments', label: 'Assessments' },
          { id: 'moderation', label: `Experiences (${overview?.pendingExperiencesCount ?? 0})` },
          { id: 'college-profile', label: 'College Profile' },
          { id: 'departments', label: 'Departments' },
          { id: 'reports', label: 'Reports' },
          { id: 'notifications', label: 'Notifications' },
          { id: 'import', label: 'CSV Import' },
          { id: 'users', label: 'Users' },
          { id: 'audit', label: 'Audit Logs' },
          { id: 'settings', label: 'Settings' },
        ]}
      />

      {tab === 'college-profile' && <AdminCollegeProfileTab />}
      {tab === 'departments' && <AdminDepartmentsTab />}
      {tab === 'assessments' && <AdminAssessmentsTab />}
      {tab === 'students' && <CollegeStudentsTab />}
      {tab === 'alumni' && <CollegeAlumniTab />}
      {tab === 'reports' && <CollegeReportsTab />}
      {tab === 'notifications' && <CollegeNotificationsTab />}
      {tab === 'settings' && <CollegeSettingsTab />}

      {tab === 'overview' && (
        <CollegeOverviewTab
          overview={overview}
          analytics={analytics}
          loadingOverview={loadingOverview}
          resolvedTheme={resolvedTheme}
          onSwitchTab={setTab}
        />
      )}

      {tab === 'moderation' && (
        <div className="space-y-4">
          <div className="w-48">
            <Select
              aria-label="Filter moderation queue"
              value={modStatus}
              onChange={(e) => {
                setModStatus(e.target.value);
                setModPage(1);
              }}
              options={[
                { value: 'pending', label: 'Pending Review' },
                { value: 'correction_requested', label: 'Correction Requested' },
                { value: 'reported', label: 'Reported Posts' },
                { value: 'approved', label: 'Approved' },
                { value: 'rejected', label: 'Rejected' },
              ]}
            />
          </div>

          {(modData?.items || []).length === 0 ? (
            <EmptyState title="Moderation queue is clear" />
          ) : (
            <>
              <div className="space-y-3">
                {modData.items.map((exp) => (
                  <Card key={exp.id}>
                    <CardContent className="p-5 flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary">{exp.companyName}</Badge>
                          <Badge variant="neutral">{exp.role}</Badge>
                          <Badge variant="warning">{exp.verificationStatus}</Badge>
                          {exp.reportsCount > 0 && (
                            <Badge variant="danger">{exp.reportsCount} report(s)</Badge>
                          )}
                          {exp.isSample && <Badge variant="amber">SAMPLE</Badge>}
                        </div>
                        <p className="text-xs text-slate-500">
                          Author: {exp.author?.name} ({exp.author?.role})
                          {exp.graduationYear ? ` • Batch ${exp.graduationYear}` : ''}
                          {exp.interviewYear ? ` • Interview ${exp.interviewYear}` : ''}
                        </p>
                        {exp.tips && (
                          <p className="text-sm text-slate-700 dark:text-slate-300">{exp.tips}</p>
                        )}
                        {(exp.technicalQuestions?.length > 0 ||
                          exp.codingProblems?.length > 0 ||
                          exp.aptitudeQuestions?.length > 0 ||
                          exp.hrQuestions?.length > 0) && (
                          <div className="mt-2 space-y-1 rounded-xl bg-slate-50 dark:bg-slate-800/40 p-2.5 text-xs">
                            {exp.technicalQuestions?.length > 0 && (
                              <p>
                                <strong>Technical:</strong> {exp.technicalQuestions.join(' | ')}
                              </p>
                            )}
                            {exp.codingProblems?.length > 0 && (
                              <p>
                                <strong>Coding:</strong> {exp.codingProblems.join(' | ')}
                              </p>
                            )}
                            {exp.aptitudeQuestions?.length > 0 && (
                              <p>
                                <strong>Aptitude:</strong> {exp.aptitudeQuestions.join(' | ')}
                              </p>
                            )}
                            {exp.hrQuestions?.length > 0 && (
                              <p>
                                <strong>HR:</strong> {exp.hrQuestions.join(' | ')}
                              </p>
                            )}
                          </div>
                        )}
                        {exp.supportingDocumentUrl && (
                          <a
                            href={exp.supportingDocumentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-xs text-indigo-600 dark:text-indigo-400 underline mt-1"
                          >
                            View supporting document
                          </a>
                        )}
                        {exp.moderationNote && (
                          <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                            Last review note: {exp.moderationNote}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            setModerateTarget({ exp, action: 'approve' });
                            setModerateReason('Verified for campus peers');
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            setModerateTarget({ exp, action: 'reject' });
                            setModerateReason('');
                          }}
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setModerateTarget({ exp, action: 'request_correction' });
                            setModerateReason('Please clarify selection round details or questions.');
                          }}
                        >
                          Request Correction
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Pagination pagination={modData.pagination} onPageChange={setModPage} />
            </>
          )}
        </div>
      )}

      {tab === 'placement-records' && (
        <div className="grid lg:grid-cols-5 gap-6">
          <AdminReportUploadPanel catalogCompanies={companiesData?.items || []} />
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Publish College Placement Record</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const branches = recordForm.branchesText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const rounds = recordForm.roundsText
                    .split('|')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((name, idx) => ({
                      order: idx + 1,
                      name,
                      roundType: name.toLowerCase().includes('hr')
                        ? 'hr_interview'
                        : name.toLowerCase().includes('assessment') ||
                            name.toLowerCase().includes('online')
                          ? 'online_assessment'
                          : name.toLowerCase().includes('coding')
                            ? 'coding_assessment'
                            : 'technical_interview',
                    }));
                  const minCtcNum = recordForm.minCtc !== '' ? Number(recordForm.minCtc) : null;
                  const maxCtcNum = recordForm.maxCtc !== '' ? Number(recordForm.maxCtc) : null;
                  const stipendNum =
                    recordForm.internshipStipend !== '' ? Number(recordForm.internshipStipend) : null;
                  const pkgSummary =
                    stipendNum !== null && minCtcNum === null && maxCtcNum === null
                      ? {
                          compensationType: 'monthly_stipend',
                          packagePeriod: 'monthly',
                          currency: 'INR',
                          unitLabel: 'Month',
                          internshipStipend: stipendNum,
                        }
                      : minCtcNum !== null || maxCtcNum !== null
                        ? {
                            compensationType: 'annual_ctc',
                            packagePeriod: 'annual',
                            currency: 'INR',
                            unitLabel: 'LPA',
                            minCtc: minCtcNum ?? maxCtcNum,
                            maxCtc: maxCtcNum ?? minCtcNum,
                            internshipStipend: stipendNum,
                          }
                        : { compensationType: 'unspecified' };

                  createPlacementRecordMutation.mutate({
                    companyId: recordForm.companyId || companiesData?.items?.[0]?.id,
                    recruitmentYear: Number(recordForm.recruitmentYear),
                    academicYear: recordForm.academicYear,
                    recruitmentType: recordForm.recruitmentType || 'on_campus',
                    recruiterListed: true,
                    campusDriveConfirmed: true,
                    eligibleBranches: branches,
                    eligibleDepartments: branches,
                    studentsEligible:
                      recordForm.studentsEligible !== '' ? Number(recordForm.studentsEligible) : null,
                    studentsAppeared:
                      recordForm.studentsAppeared !== '' ? Number(recordForm.studentsAppeared) : null,
                    studentsSelected:
                      recordForm.studentsSelected !== '' ? Number(recordForm.studentsSelected) : null,
                    offersIssued:
                      recordForm.offersIssued !== '' ? Number(recordForm.offersIssued) : null,
                    studentsPlaced:
                      recordForm.studentsPlaced !== '' ? Number(recordForm.studentsPlaced) : null,
                    eligibility: {
                      minCgpa: recordForm.minCgpa !== '' ? Number(recordForm.minCgpa) : null,
                      backlogPolicy: recordForm.backlogPolicy,
                    },
                    roles: recordForm.roleTitle
                      ? [
                          {
                            title: recordForm.roleTitle,
                            packageDetails: pkgSummary,
                          },
                        ]
                      : [],
                    packageSummary: pkgSummary,
                    rounds,
                    sourceName: recordForm.sourceName,
                    sourceUrl: recordForm.sourceUrl,
                    verificationStatus: recordForm.verificationStatus,
                  });
                }}
                className="space-y-3"
              >
                <Input
                  label="Filter Company Directory"
                  placeholder="Type company name (e.g. Google, TCS)..."
                  value={companyPickerSearch}
                  onChange={(e) => setCompanyPickerSearch(e.target.value)}
                />
                <Select
                  label="Company"
                  value={recordForm.companyId || companiesData?.items?.[0]?.id || ''}
                  onChange={(e) => setRecordForm({ ...recordForm, companyId: e.target.value })}
                  options={(companiesData?.items || []).map((c) => ({
                    value: c.id,
                    label: `${c.name} (${c.primaryCategory || c.industry})`,
                  }))}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Recruitment Year"
                    type="number"
                    required
                    value={recordForm.recruitmentYear}
                    onChange={(e) =>
                      setRecordForm({ ...recordForm, recruitmentYear: e.target.value })
                    }
                  />
                  <Input
                    label="Academic Year"
                    required
                    value={recordForm.academicYear}
                    onChange={(e) => setRecordForm({ ...recordForm, academicYear: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Recruitment Type"
                    value={recordForm.recruitmentType}
                    onChange={(e) =>
                      setRecordForm({ ...recordForm, recruitmentType: e.target.value })
                    }
                    options={[
                      { value: 'on_campus', label: 'On-Campus' },
                      { value: 'off_campus', label: 'Off-Campus' },
                      { value: 'internship', label: 'Internship' },
                      { value: 'pool_campus', label: 'Pool Campus' },
                    ]}
                  />
                  <Input
                    label="Students Placed (distinct from offers)"
                    type="number"
                    value={recordForm.studentsPlaced}
                    onChange={(e) =>
                      setRecordForm({ ...recordForm, studentsPlaced: e.target.value })
                    }
                  />
                </div>
                <Input
                  label="Eligible Branches (comma-separated, leave blank if unpublished)"
                  placeholder="CSE, ECE, IT"
                  value={recordForm.branchesText}
                  onChange={(e) => setRecordForm({ ...recordForm, branchesText: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Students Appeared (blank if unpublished)"
                    type="number"
                    value={recordForm.studentsAppeared}
                    onChange={(e) =>
                      setRecordForm({ ...recordForm, studentsAppeared: e.target.value })
                    }
                  />
                  <Input
                    label="Students Selected (blank if unpublished)"
                    type="number"
                    value={recordForm.studentsSelected}
                    onChange={(e) =>
                      setRecordForm({ ...recordForm, studentsSelected: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Offers Issued (blank if unpublished)"
                    type="number"
                    value={recordForm.offersIssued}
                    onChange={(e) => setRecordForm({ ...recordForm, offersIssued: e.target.value })}
                  />
                  <Input
                    label="Min CGPA (blank if unpublished)"
                    type="number"
                    step="0.1"
                    value={recordForm.minCgpa}
                    onChange={(e) => setRecordForm({ ...recordForm, minCgpa: e.target.value })}
                  />
                </div>
                <Input
                  label="Job Role Title (optional)"
                  placeholder="Software Development Engineer"
                  value={recordForm.roleTitle}
                  onChange={(e) => setRecordForm({ ...recordForm, roleTitle: e.target.value })}
                />
                <div className="grid grid-cols-3 gap-3">
                  <Input
                    label="Min CTC LPA"
                    type="number"
                    step="0.1"
                    value={recordForm.minCtc}
                    onChange={(e) => setRecordForm({ ...recordForm, minCtc: e.target.value })}
                  />
                  <Input
                    label="Max CTC LPA"
                    type="number"
                    step="0.1"
                    value={recordForm.maxCtc}
                    onChange={(e) => setRecordForm({ ...recordForm, maxCtc: e.target.value })}
                  />
                  <Input
                    label="Stipend (₹/mo)"
                    type="number"
                    value={recordForm.internshipStipend}
                    onChange={(e) =>
                      setRecordForm({ ...recordForm, internshipStipend: e.target.value })
                    }
                  />
                </div>
                <Input
                  label="Rounds (pipe-separated in order)"
                  value={recordForm.roundsText}
                  onChange={(e) => setRecordForm({ ...recordForm, roundsText: e.target.value })}
                />
                <Input
                  label="Official Source Name"
                  required
                  placeholder="Placement Cell Report 2024-25"
                  value={recordForm.sourceName}
                  onChange={(e) => setRecordForm({ ...recordForm, sourceName: e.target.value })}
                />
                <Input
                  label="Official Source URL"
                  type="url"
                  required
                  placeholder="https://college.edu/placements/report"
                  value={recordForm.sourceUrl}
                  onChange={(e) => setRecordForm({ ...recordForm, sourceUrl: e.target.value })}
                />
                <Select
                  label="Verification Status"
                  value={recordForm.verificationStatus}
                  onChange={(e) =>
                    setRecordForm({ ...recordForm, verificationStatus: e.target.value })
                  }
                  options={[
                    { value: 'VERIFIED', label: 'VERIFIED (Official source confirmed)' },
                    { value: 'PENDING', label: 'PENDING (Awaiting review)' },
                    { value: 'OUTDATED', label: 'OUTDATED (Needs revalidation)' },
                    { value: 'UNAVAILABLE', label: 'UNAVAILABLE' },
                  ]}
                />
                <Button
                  type="submit"
                  size="sm"
                  loading={createPlacementRecordMutation.isPending}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Save Official Record
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>College Placement Records ({user?.college?.name})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingRecords ? (
                <SkeletonCard />
              ) : (placementRecordsData?.items || []).length === 0 ? (
                <EmptyState
                  title="No college placement records yet"
                  description="Submit official campus recruitment records using official college placement portals or reports."
                />
              ) : (
                <>
                  <div className="space-y-2.5">
                    {placementRecordsData.items.map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <CompanyLogo company={rec.companyId} size="sm" />
                            <span className="font-bold text-sm">{rec.companyId?.name}</span>
                            <Badge variant="neutral">{rec.recruitmentYear}</Badge>
                            <Badge
                              variant={
                                rec.verificationStatus === 'VERIFIED'
                                  ? 'success'
                                  : rec.verificationStatus === 'PENDING'
                                    ? 'amber'
                                    : 'neutral'
                              }
                            >
                              {rec.verificationStatus}
                            </Badge>
                          </div>
                          <p className="text-slate-500">
                            Branches:{' '}
                            {rec.eligibleBranches?.length
                              ? rec.eligibleBranches.join(', ')
                              : 'Not published by the college.'}{' '}
                            &bull; Source: {rec.sourceName || 'Official Portal'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Select
                            aria-label={`Verification status for ${rec.companyId?.name}`}
                            value={rec.verificationStatus}
                            onChange={(e) =>
                              verifyRecordMutation.mutate({
                                id: rec.id,
                                verificationStatus: e.target.value,
                              })
                            }
                            options={[
                              { value: 'VERIFIED', label: 'VERIFIED' },
                              { value: 'PENDING', label: 'PENDING' },
                              { value: 'OUTDATED', label: 'OUTDATED' },
                              { value: 'UNAVAILABLE', label: 'UNAVAILABLE' },
                            ]}
                          />
                          <button
                            type="button"
                            aria-label="Delete record"
                            onClick={() => deleteRecordMutation.mutate(rec.id)}
                            className="text-slate-400 hover:text-red-600 p-1.5"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Pagination
                    pagination={placementRecordsData?.pagination}
                    onPageChange={setRecordPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'catalog' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Add Company</CardTitle>
              <p className="text-xs text-slate-500">
                Global company duplicates by name or domain are blocked automatically. Use Placements to link existing global employers.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createCompanyMutation.mutate({
                    name: companyForm.name,
                    industry: companyForm.industry,
                    tier: companyForm.tier,
                    averagePackageLpa: Number(companyForm.averagePackageLpa),
                    rolesOffered: companyForm.rolesText.split(',').map((s) => s.trim()).filter(Boolean),
                    requiredSkills: companyForm.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
                  });
                }}
                className="space-y-3"
              >
                <Input
                  label="Company name"
                  required
                  value={companyForm.name}
                  onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Industry"
                    value={companyForm.industry}
                    onChange={(e) => setCompanyForm({ ...companyForm, industry: e.target.value })}
                  />
                  <Input
                    label="Avg Package (LPA)"
                    type="number"
                    value={companyForm.averagePackageLpa}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, averagePackageLpa: e.target.value })
                    }
                  />
                </div>
                <Input
                  label="Roles (comma-separated)"
                  value={companyForm.rolesText}
                  onChange={(e) => setCompanyForm({ ...companyForm, rolesText: e.target.value })}
                />
                <Button type="submit" size="sm" loading={createCompanyMutation.isPending}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Save Company
                </Button>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto pt-2">
                {(companiesData?.items || []).map((c) => (
                  <div key={c.id} className="py-2 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <CompanyLogo company={c} size="sm" />
                      <span className="font-semibold">
                        {c.name} {c.isGlobalCatalog ? '(Global Directory)' : `(${c.averagePackageLpa} LPA)`}
                      </span>
                    </div>
                    {!c.isGlobalCatalog && (
                      <button
                        type="button"
                        aria-label={`Delete ${c.name}`}
                        onClick={() => deleteCompanyMutation.mutate(c.id)}
                        className="text-slate-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add Interview Question</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createQuestionMutation.mutate(questionForm);
                }}
                className="space-y-3"
              >
                <Input
                  label="Question title"
                  required
                  value={questionForm.title}
                  onChange={(e) => setQuestionForm({ ...questionForm, title: e.target.value })}
                />
                <Input
                  label="Prompt"
                  required
                  value={questionForm.prompt}
                  onChange={(e) => setQuestionForm({ ...questionForm, prompt: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="DSA Topic"
                    value={questionForm.dsaTopic}
                    onChange={(e) => setQuestionForm({ ...questionForm, dsaTopic: e.target.value })}
                    options={[
                      { value: 'arrays', label: 'Arrays' },
                      { value: 'hashing', label: 'Hashing' },
                      { value: 'trees', label: 'Trees' },
                      { value: 'graphs', label: 'Graphs' },
                      { value: 'dp', label: 'DP' },
                    ]}
                  />
                  <Select
                    label="Difficulty"
                    value={questionForm.difficulty}
                    onChange={(e) => setQuestionForm({ ...questionForm, difficulty: e.target.value })}
                    options={[
                      { value: 'easy', label: 'Easy' },
                      { value: 'medium', label: 'Medium' },
                      { value: 'hard', label: 'Hard' },
                    ]}
                  />
                </div>
                <Button type="submit" size="sm" loading={createQuestionMutation.isPending}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Question
                </Button>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto pt-2">
                {(questionsData?.items || []).map((q) => (
                  <div key={q._id} className="py-2 flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold truncate">{q.title}</span>
                    <button
                      type="button"
                      aria-label={`Delete ${q.title}`}
                      onClick={() => deleteQuestionMutation.mutate(q._id)}
                      className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <Pagination pagination={questionsData?.pagination} onPageChange={setQPage} />
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'import' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-indigo-600" aria-hidden="true" />
              Bulk CSV Import with Row-Level Validation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="w-56">
              <Select
                label="Entity to import"
                value={csvEntity}
                onChange={(e) => setCsvEntity(e.target.value)}
                options={[
                  { value: 'companies', label: 'Companies CSV' },
                  { value: 'questions', label: 'Questions CSV' },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="csv-textarea" className="block text-sm font-medium">
                Paste CSV rows
              </label>
              <textarea
                id="csv-textarea"
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 font-mono text-xs"
              />
            </div>
            <Button onClick={() => csvImportMutation.mutate()} loading={csvImportMutation.isPending}>
              Run Validated Import
            </Button>

            {importResult && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                <p className="font-bold">
                  Imported: {importResult.importedCount} &bull; Failed: {importResult.failedCount}
                </p>
                {importResult.errors?.map((err) => (
                  <p key={err.rowNumber} className="text-red-600 dark:text-red-400">
                    Row {err.rowNumber}: {err.message}
                  </p>
                ))}
                {importResult.errorReportCsv && (
                  <Button size="sm" variant="outline" onClick={downloadErrorReport}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download Error Report CSV
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          {loadingUsers ? (
            <SkeletonCard />
          ) : (
            <>
              <Table
                data={usersData?.items || []}
                columns={[
                  {
                    key: 'name',
                    header: 'Member',
                    render: (row) => (
                      <div>
                        <div className="font-semibold flex items-center gap-2">
                          <span>{row.name}</span>
                          {row.isSample && <Badge variant="amber">SAMPLE</Badge>}
                        </div>
                        <div className="text-xs text-slate-500">{row.email}</div>
                      </div>
                    ),
                  },
                  {
                    key: 'role',
                    header: 'Role',
                    render: (row) =>
                      row.id === user?.id ? (
                        <Badge variant="primary">{row.role}</Badge>
                      ) : (
                        <Select
                          aria-label={`Change role for ${row.name}`}
                          value={row.role}
                          onChange={(e) =>
                            updateUserMutation.mutate({
                              id: row.id,
                              payload: { role: e.target.value },
                            })
                          }
                          options={[
                            { value: 'student', label: 'student' },
                            { value: 'alumni', label: 'alumni' },
                          ]}
                        />
                      ),
                  },
                  {
                    key: 'actions',
                    header: 'Status',
                    render: (row) =>
                      row.id === user?.id ? (
                        <Badge variant="neutral">Current User</Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            updateUserMutation.mutate({
                              id: row.id,
                              payload: { isActive: row.isActive === false },
                            })
                          }
                        >
                          {row.isActive === false ? 'Activate' : 'Deactivate'}
                        </Button>
                      ),
                  },
                ]}
              />
              <Pagination pagination={usersData?.pagination} onPageChange={setUsersPage} />
            </>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-4">
          <Table
            keyField="_id"
            data={auditData?.items || []}
            columns={[
              {
                key: 'action',
                header: 'Action',
                render: (row) => <Badge variant="primary">{row.action}</Badge>,
              },
              {
                key: 'actor',
                header: 'Actor',
                render: (row) => row.actorId?.name || row.actorRole || 'System',
              },
              { key: 'resourceType', header: 'Resource' },
              {
                key: 'createdAt',
                header: 'Timestamp',
                render: (row) => new Date(row.createdAt).toLocaleString(),
              },
            ]}
          />
          <Pagination pagination={auditData?.pagination} onPageChange={setAuditPage} />
        </div>
      )}

      <Modal
        open={Boolean(moderateTarget)}
        onClose={() => setModerateTarget(null)}
        title={
          moderateTarget?.action === 'approve'
            ? 'Approve Interview Story'
            : moderateTarget?.action === 'request_correction'
              ? 'Request Correction on Interview Story'
              : 'Reject Interview Story'
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            moderateMutation.mutate({
              id: moderateTarget.exp.id,
              action: moderateTarget.action,
              reason: moderateReason,
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Moderation note / reason"
            value={moderateReason}
            onChange={(e) => setModerateReason(e.target.value)}
            placeholder="Recorded in audit log and sent to the author"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModerateTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={moderateTarget?.action === 'reject' ? 'danger' : 'primary'}
              loading={moderateMutation.isPending}
            >
              Confirm {moderateTarget?.action}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
