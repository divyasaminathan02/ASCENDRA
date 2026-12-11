import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Building2,
  ClipboardCheck,
  Plus,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useSearchParams } from 'react-router-dom';
import { CompanyLogo } from '@/components/brand/CompanyLogo';
import { SuperadminPlacementsTab } from '@/components/placements/SuperadminPlacementsTab';
import { SuperadminOverviewTab, SuperadminReportsTab } from '@/components/superadmin/SuperadminOverviewAndReportsTab';
import {
  SuperadminAdminsTab,
  SuperadminExperiencesTab,
  SuperadminAuditAndSettingsTab,
} from '@/components/superadmin/SuperadminUsersAndGovernanceTab';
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

export function SuperadminCollegesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'overview';
  const setTab = (next) => {
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });
  };
  const [page, setPage] = useState(1);
  const [collegeSearch, setCollegeSearch] = useState('');
  const [collegeStateFilter, setCollegeStateFilter] = useState('');
  const [collegeCityFilter, setCollegeCityFilter] = useState('');
  const [originFilter, setOriginFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [userCategoryFilter, setUserCategoryFilter] = useState('all');
  const [userCollegeFilter, setUserCollegeFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [userPage, setUserPage] = useState(1);
  const [confirmUserModal, setConfirmUserModal] = useState(null);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [dupModalOpen, setDupModalOpen] = useState(false);
  const [collegeModalOpen, setCollegeModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [companyDupModalOpen, setCompanyDupModalOpen] = useState(false);
  const [editingCompanyId, setEditingCompanyId] = useState(null);
  const [companyPage, setCompanyPage] = useState(1);
  const [companySearch, setCompanySearch] = useState('');
  const [companyClassFilter, setCompanyClassFilter] = useState('all');
  const [companyStatusFilter, setCompanyStatusFilter] = useState('all');
  const [assessModalOpen, setAssessModalOpen] = useState(false);

  const [collegeForm, setCollegeForm] = useState({
    name: '',
    code: '',
    collegeType: 'Engineering College',
    city: '',
    state: '',
    website: '',
  });
  const [adminForm, setAdminForm] = useState({ collegeId: '', name: '', email: '', password: '' });
  const [companyForm, setCompanyForm] = useState({
    name: '',
    primaryCategory: 'Technology',
    industry: 'Technology',
    domain: '',
    website: '',
    careersUrl: '',
    linkedinUrl: '',
    logoUrl: '',
    headquarters: '',
    country: '',
    shortDescription: '',
    dataClassification: 'admin_added',
    verificationStatus: 'VERIFIED',
  });
  const [assessForm, setAssessForm] = useState({
    title: '',
    category: 'technical',
    durationMinutes: '30',
    qPrompt: '',
    qOptA: '',
    qOptB: '',
    qCorrect: '',
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [
      'superadmin-colleges',
      page,
      collegeSearch,
      collegeStateFilter,
      collegeCityFilter,
      originFilter,
    ],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/colleges', {
        params: {
          page,
          limit: 12,
          search: collegeSearch || undefined,
          state: collegeStateFilter || undefined,
          city: collegeCityFilter || undefined,
          origin: originFilter,
        },
      });
      return res.data;
    },
  });

  const { data: duplicateGroups = [], refetch: refetchDuplicates } = useQuery({
    queryKey: ['superadmin-college-duplicates'],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/colleges/duplicates');
      return res.data;
    },
    enabled: dupModalOpen,
  });

  const { data: adminsData } = useQuery({
    queryKey: ['superadmin-admins'],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/admins');
      return res.data.items;
    },
  });

  const { data: companiesResponse } = useQuery({
    queryKey: ['superadmin-companies', companyPage, companySearch, companyClassFilter, companyStatusFilter],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/companies', {
        params: {
          page: companyPage,
          limit: 15,
          search: companySearch || undefined,
          classification: companyClassFilter,
          verificationStatus: companyStatusFilter,
        },
      });
      return res.data;
    },
    enabled: tab === 'companies',
  });

  const { data: companyDuplicates = [], refetch: refetchCompanyDuplicates } = useQuery({
    queryKey: ['superadmin-company-duplicates'],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/companies/duplicates');
      return res.data;
    },
    enabled: companyDupModalOpen,
  });

  const { data: globalAssessments = [] } = useQuery({
    queryKey: ['superadmin-assessments'],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/assessments');
      return res.data;
    },
    enabled: tab === 'assessments',
  });

  const { data: usersResponse } = useQuery({
    queryKey: [
      'superadmin-users',
      userPage,
      userSearch,
      userCategoryFilter,
      userCollegeFilter,
      userStatusFilter,
    ],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/users', {
        params: {
          page: userPage,
          limit: 15,
          search: userSearch || undefined,
          userCategory: userCategoryFilter !== 'all' ? userCategoryFilter : undefined,
          collegeId: userCollegeFilter !== 'all' ? userCollegeFilter : undefined,
          status: userStatusFilter !== 'all' ? userStatusFilter : undefined,
        },
      });
      return res.data;
    },
    enabled: tab === 'users',
  });
  const usersData = usersResponse?.items || [];

  const colleges = data?.items || [];
  const pagination = data?.pagination;

  const createCollegeMutation = useMutation({
    mutationFn: (payload) => api.post('/superadmin/colleges', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-colleges'] });
      queryClient.invalidateQueries({ queryKey: ['public-colleges'] });
      setCollegeModalOpen(false);
      setCollegeForm({
        name: '',
        code: '',
        collegeType: 'Engineering College',
        city: '',
        state: '',
        website: '',
      });
      toast({ title: 'College onboarded', type: 'success' });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
  });

  const toggleCollegeMutation = useMutation({
    mutationFn: ({ id, ...patch }) => api.patch(`/superadmin/colleges/${id}`, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-colleges'] });
      queryClient.invalidateQueries({ queryKey: ['public-colleges'] });
      toast({ title: 'College record updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
  });

  const syncCollegesMutation = useMutation({
    mutationFn: () => api.post('/superadmin/colleges/sync', { maxPages: 4, includeHipoLabs: true }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-colleges'] });
      queryClient.invalidateQueries({ queryKey: ['public-colleges'] });
      const d = res.data.data;
      toast({
        title: `Synced ${d.insertedCount} new colleges (${d.duplicatesSkippedCount} duplicates skipped)`,
        type: 'success',
      });
    },
    onError: (err) => toast({ title: 'Sync failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const mergeDuplicateMutation = useMutation({
    mutationFn: (payload) => api.post('/superadmin/colleges/merge', payload),
    onSuccess: () => {
      refetchDuplicates();
      queryClient.invalidateQueries({ queryKey: ['superadmin-colleges'] });
      toast({ title: 'Merged duplicate college safely', type: 'success' });
    },
    onError: (err) => toast({ title: 'Merge failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const createAdminMutation = useMutation({
    mutationFn: (payload) => api.post('/superadmin/admins', payload),
    onSuccess: () => {
      setAdminModalOpen(false);
      setAdminForm({ collegeId: '', name: '', email: '', password: '' });
      queryClient.invalidateQueries({ queryKey: ['superadmin-admins'] });
      toast({ title: 'College Admin added', type: 'success' });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
  });

  const toggleAdminMutation = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/superadmin/admins/${id}`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-admins'] });
      toast({ title: 'Admin access updated', type: 'success' });
    },
  });

  const resetCompanyForm = () => {
    setEditingCompanyId(null);
    setCompanyForm({
      name: '',
      primaryCategory: 'Technology',
      industry: 'Technology',
      domain: '',
      website: '',
      careersUrl: '',
      linkedinUrl: '',
      logoUrl: '',
      headquarters: '',
      country: '',
      shortDescription: '',
      dataClassification: 'admin_added',
      verificationStatus: 'VERIFIED',
    });
  };

  const saveCompanyMutation = useMutation({
    mutationFn: (payload) =>
      editingCompanyId
        ? api.patch(`/superadmin/companies/${editingCompanyId}`, payload)
        : api.post('/superadmin/companies', payload),
    onSuccess: () => {
      setCompanyModalOpen(false);
      resetCompanyForm();
      queryClient.invalidateQueries({ queryKey: ['superadmin-companies'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast({
        title: editingCompanyId ? 'Company updated' : 'Company added to directory',
        type: 'success',
      });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
  });

  const updateCompanyStatusMutation = useMutation({
    mutationFn: ({ id, ...patch }) => api.patch(`/superadmin/companies/${id}`, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-companies'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast({ title: 'Company verification updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
  });

  const syncCompaniesMutation = useMutation({
    mutationFn: () =>
      api.post('/superadmin/companies/sync', {
        mode: 'enrich_and_discover',
        enrichLimit: 100,
        discoverLimit: 35,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-companies'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      const d = res.data.data;
      toast({
        title: `Wikidata sync: ${d.enrichedExisting} enriched, ${d.importedNew} imported`,
        type: 'success',
      });
    },
    onError: (err) => toast({ title: 'Company sync failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const mergeCompanyMutation = useMutation({
    mutationFn: (payload) => api.post('/superadmin/companies/merge', payload),
    onSuccess: () => {
      refetchCompanyDuplicates();
      queryClient.invalidateQueries({ queryKey: ['superadmin-companies'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast({ title: 'Merged duplicate companies safely', type: 'success' });
    },
    onError: (err) => toast({ title: 'Merge failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const createAssessmentMutation = useMutation({
    mutationFn: (payload) => api.post('/superadmin/assessments', payload),
    onSuccess: () => {
      setAssessModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['superadmin-assessments'] });
      toast({ title: 'Global assessment published', type: 'success' });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
  });

  const toggleUserMutation = useMutation({
    mutationFn: ({ id, isActive, role, suspensionReason: reason }) =>
      api.patch(`/superadmin/users/${id}`, { isActive, role, suspensionReason: reason }),
    onSuccess: () => {
      setConfirmUserModal(null);
      setSuspensionReason('');
      queryClient.invalidateQueries({ queryKey: ['superadmin-users'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-audit-logs'] });
      toast({ title: 'User account updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight">
            Super Admin Platform Governance
          </h1>
          <p className="text-sm text-[#5A4D3E] dark:text-[#A99B87]">
            Control approved colleges, institutional admins, central employers, global assessments,
            and platform verification oversight.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            loading={syncCollegesMutation.isPending}
            onClick={() => syncCollegesMutation.mutate()}
          >
            Sync Real Colleges (OpenAlex/HipoLabs)
          </Button>
          <Button variant="outline" onClick={() => setDupModalOpen(true)}>
            Review Duplicates
          </Button>
          <Button variant="outline" onClick={() => setAdminModalOpen(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add College Admin
          </Button>
          <Button onClick={() => setCollegeModalOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Onboard College
          </Button>
        </div>
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Global Overview', icon: BarChart3 },
          { id: 'colleges', label: 'Colleges', icon: Building2 },
          { id: 'companies', label: 'Companies', icon: ShieldCheck },
          { id: 'users', label: 'Users & Access', icon: Users },
          { id: 'admins', label: 'College Admins', icon: Users },
          { id: 'placements', label: 'Placements', icon: ClipboardCheck },
          { id: 'experiences', label: 'Experiences', icon: ShieldCheck },
          { id: 'assessments', label: 'Assessments', icon: ClipboardCheck },
          { id: 'verification', label: 'Verification Centre', icon: ShieldCheck },
          { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
          { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
          { id: 'settings', label: 'Platform Settings', icon: Building2 },
        ]}
      />

      {tab === 'overview' && <SuperadminOverviewTab />}
      {tab === 'admins' && (
        <SuperadminAdminsTab
          colleges={colleges}
          onOpenCreateAdmin={() => setAdminModalOpen(true)}
        />
      )}
      {tab === 'experiences' && <SuperadminExperiencesTab colleges={colleges} />}
      {tab === 'verification' && (
        <SuperadminAuditAndSettingsTab
          mode="verification"
          colleges={colleges}
          onSwitchTab={setTab}
        />
      )}
      {tab === 'reports' && <SuperadminReportsTab />}
      {tab === 'audit' && <SuperadminAuditAndSettingsTab mode="audit" colleges={colleges} />}
      {tab === 'notifications' && (
        <SuperadminAuditAndSettingsTab mode="notifications" colleges={colleges} />
      )}
      {tab === 'settings' && <SuperadminAuditAndSettingsTab mode="settings" colleges={colleges} />}

      {tab === 'colleges' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-3">
            <Input
              placeholder="Search colleges by name, city, or code..."
              value={collegeSearch}
              onChange={(e) => {
                setCollegeSearch(e.target.value);
                setPage(1);
              }}
              className="sm:max-w-xs"
            />
            <Input
              placeholder="State filter..."
              value={collegeStateFilter}
              onChange={(e) => {
                setCollegeStateFilter(e.target.value);
                setPage(1);
              }}
              className="sm:w-40"
            />
            <Input
              placeholder="City filter..."
              value={collegeCityFilter}
              onChange={(e) => {
                setCollegeCityFilter(e.target.value);
                setPage(1);
              }}
              className="sm:w-40"
            />
            <Select
              value={originFilter}
              onChange={(e) => {
                setOriginFilter(e.target.value);
                setPage(1);
              }}
              className="sm:w-56"
              options={[
                { value: 'all', label: 'All origins' },
                { value: 'officially_verified', label: 'Officially Verified' },
                { value: 'source_imported', label: 'Source Imported' },
                { value: 'community_contributed', label: 'Community Contributed' },
                { value: 'demo_data', label: 'Demo Data' },
              ]}
            />
          </div>
          {isLoading ? (
            <SkeletonCard />
          ) : isError ? (
            <EmptyState title="Could not load colleges" actionLabel="Retry" onAction={() => refetch()} />
          ) : (
            <>
              <Table
                data={colleges}
                columns={[
                  {
                    key: 'name',
                    header: 'College',
                    render: (row) => (
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 font-semibold">
                          <span>{row.name}</span>
                          {row.isSample && <Badge variant="amber">SAMPLE</Badge>}
                        </div>
                        {row.sourceName && (
                          <p className="text-[11px] text-[#82715D]">{row.sourceName}</p>
                        )}
                      </div>
                    ),
                  },
                  { key: 'code', header: 'Code', render: (row) => <Badge variant="primary">{row.code}</Badge> },
                  {
                    key: 'origin',
                    header: 'Verification',
                    render: (row) => (
                      <Badge
                        variant={
                          row.dataOrigin === 'officially_verified'
                            ? 'success'
                            : row.dataOrigin === 'demo_data'
                              ? 'neutral'
                              : 'amber'
                        }
                      >
                        {row.dataOrigin || 'verified'}
                      </Badge>
                    ),
                  },
                  {
                    key: 'city',
                    header: 'Location',
                    render: (row) => `${row.city || ''}${row.state ? `, ${row.state}` : ''}`,
                  },
                  { key: 'usersCount', header: 'Members' },
                  {
                    key: 'status',
                    header: 'Actions',
                    render: (row) => (
                      <div className="flex flex-wrap gap-1.5">
                        {row.dataOrigin !== 'officially_verified' && !row.isSample && (
                          <Button
                            size="sm"
                            variant="amber"
                            onClick={() =>
                              toggleCollegeMutation.mutate({
                                id: row.id,
                                dataOrigin: 'officially_verified',
                                verificationStatus: 'VERIFIED',
                              })
                            }
                          >
                            Verify
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            toggleCollegeMutation.mutate({ id: row.id, isActive: !row.isActive })
                          }
                        >
                          {row.isActive ? 'Approved' : 'Inactive'}
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
              <Pagination pagination={pagination} onPageChange={setPage} />
            </>
          )}

          {adminsData?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>College Administrators ({adminsData.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {adminsData.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D5C4A1]/15 p-3 text-sm"
                  >
                    <div>
                      <p className="font-bold">{a.name}</p>
                      <p className="text-xs text-[#82715D]">
                        {a.email} • {a.college?.name || 'College'}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleAdminMutation.mutate({ id: a.id, isActive: !a.isActive })}
                    >
                      {a.isActive ? 'Active' : 'Suspended'}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {tab === 'companies' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
              <Input
                aria-label="Search companies"
                placeholder="Search company, domain, industry..."
                value={companySearch}
                onChange={(e) => {
                  setCompanySearch(e.target.value);
                  setCompanyPage(1);
                }}
              />
              <Select
                aria-label="Filter classification"
                value={companyClassFilter}
                onChange={(e) => {
                  setCompanyClassFilter(e.target.value);
                  setCompanyPage(1);
                }}
                options={[
                  { value: 'all', label: 'All Origins' },
                  { value: 'officially_verified', label: 'Officially Verified' },
                  { value: 'source_imported', label: 'Source Imported' },
                  { value: 'admin_added', label: 'Admin Added' },
                  { value: 'demo_data', label: 'Demo Data' },
                ]}
              />
              <Select
                aria-label="Filter status"
                value={companyStatusFilter}
                onChange={(e) => {
                  setCompanyStatusFilter(e.target.value);
                  setCompanyPage(1);
                }}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'PENDING', label: 'Pending Review' },
                  { value: 'VERIFIED', label: 'Verified' },
                  { value: 'REJECTED', label: 'Rejected' },
                  { value: 'UNVERIFIED', label: 'Unverified' },
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                loading={syncCompaniesMutation.isPending}
                onClick={() => syncCompaniesMutation.mutate()}
              >
                Sync Wikidata Companies
              </Button>
              <Button variant="outline" onClick={() => setCompanyDupModalOpen(true)}>
                Review Duplicates
              </Button>
              <Button
                onClick={() => {
                  resetCompanyForm();
                  setCompanyModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Add Company
              </Button>
            </div>
          </div>

          <Table
            data={companiesResponse?.items || []}
            columns={[
              {
                key: 'name',
                header: 'Company',
                render: (row) => (
                  <div className="flex items-center gap-2.5">
                    <CompanyLogo company={row} size="sm" />
                    <div>
                      <p className="font-semibold">{row.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {row.domain || 'No domain'} {row.headquarters ? `• ${row.headquarters}` : ''}
                      </p>
                    </div>
                  </div>
                ),
              },
              { key: 'primaryCategory', header: 'Industry' },
              {
                key: 'dataClassification',
                header: 'Source & Origin',
                render: (row) => (
                  <div>
                    <Badge
                      variant={
                        row.dataClassification === 'officially_verified'
                          ? 'success'
                          : row.dataClassification === 'source_imported'
                            ? 'primary'
                            : row.dataClassification === 'demo_data'
                              ? 'amber'
                              : 'neutral'
                      }
                    >
                      {(row.dataClassification || 'admin_added').replace(/_/g, ' ')}
                    </Badge>
                    <p className="text-[10px] text-slate-400 mt-0.5">{row.sourceProvider || row.source}</p>
                  </div>
                ),
              },
              {
                key: 'verificationStatus',
                header: 'Status',
                render: (row) => (
                  <Badge
                    variant={
                      row.verificationStatus === 'VERIFIED'
                        ? 'success'
                        : row.verificationStatus === 'REJECTED'
                          ? 'danger'
                          : 'amber'
                    }
                  >
                    {row.verificationStatus || 'UNVERIFIED'}
                  </Badge>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (row) => (
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingCompanyId(row.id);
                        setCompanyForm({
                          name: row.name || '',
                          primaryCategory: row.primaryCategory || row.industry || 'Technology',
                          industry: row.industry || row.primaryCategory || 'Technology',
                          domain: row.domain || '',
                          website: row.website || '',
                          careersUrl: row.careersUrl || '',
                          linkedinUrl: row.linkedinUrl || '',
                          logoUrl: row.logoUrl || '',
                          headquarters: row.headquarters || '',
                          country: row.country || '',
                          shortDescription: row.shortDescription || row.description || '',
                          dataClassification: row.dataClassification || 'admin_added',
                          verificationStatus: row.verificationStatus || 'UNVERIFIED',
                        });
                        setCompanyModalOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    {row.verificationStatus !== 'VERIFIED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateCompanyStatusMutation.mutate({
                            id: row.id,
                            verificationStatus: 'VERIFIED',
                            dataClassification: 'officially_verified',
                          })
                        }
                      >
                        Approve
                      </Button>
                    )}
                    {row.verificationStatus !== 'REJECTED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateCompanyStatusMutation.mutate({
                            id: row.id,
                            verificationStatus: 'REJECTED',
                          })
                        }
                      >
                        Reject
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
          {companiesResponse?.pagination && (
            <Pagination pagination={companiesResponse.pagination} onPageChange={setCompanyPage} />
          )}
        </div>
      )}

      {tab === 'placements' && <SuperadminPlacementsTab colleges={colleges} />}

      {tab === 'assessments' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setAssessModalOpen(true)}>
              <Plus className="h-4 w-4" /> Create Global Practice Assessment
            </Button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {globalAssessments.map((a) => (
              <Card key={a.id}>
                <CardContent className="p-5 space-y-2">
                  <Badge variant="amber">{a.category}</Badge>
                  <p className="font-bold">{a.title}</p>
                  <p className="text-xs text-[#82715D]">
                    {a.questionCount} questions • {a.durationMinutes} min • {a.attemptsCount || 0} attempts
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input
              aria-label="Search users"
              placeholder="Search name or email..."
              value={userSearch}
              onChange={(e) => {
                setUserSearch(e.target.value);
                setUserPage(1);
              }}
            />
            <Select
              aria-label="Filter user category"
              value={userCategoryFilter}
              onChange={(e) => {
                setUserCategoryFilter(e.target.value);
                setUserPage(1);
              }}
              options={[
                { value: 'all', label: 'All Categories' },
                { value: 'incoming_student', label: 'Incoming Student' },
                { value: 'student', label: 'Current Student' },
                { value: 'alumni', label: 'Alumni' },
                { value: 'admin', label: 'College Admin' },
                { value: 'superadmin', label: 'Super Admin' },
              ]}
            />
            <Select
              aria-label="Filter user college"
              value={userCollegeFilter}
              onChange={(e) => {
                setUserCollegeFilter(e.target.value);
                setUserPage(1);
              }}
              options={[
                { value: 'all', label: 'All Colleges' },
                ...colleges.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Select
              aria-label="Filter account status"
              value={userStatusFilter}
              onChange={(e) => {
                setUserStatusFilter(e.target.value);
                setUserPage(1);
              }}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'active', label: 'Active' },
                { value: 'suspended', label: 'Suspended' },
              ]}
            />
          </div>

          <Table
            data={usersData || []}
            columns={[
              {
                key: 'name',
                header: 'User',
                render: (r) => (
                  <div>
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-xs text-slate-500">{r.email}</p>
                  </div>
                ),
              },
              {
                key: 'role',
                header: 'Category / Role',
                render: (r) => (
                  <Select
                    aria-label={`Change role for ${r.name}`}
                    value={r.role}
                    onChange={(e) => toggleUserMutation.mutate({ id: r.id, role: e.target.value })}
                    options={[
                      { value: 'incoming_student', label: 'Incoming Student' },
                      { value: 'student', label: 'Current Student' },
                      { value: 'alumni', label: 'Alumni' },
                      { value: 'admin', label: 'College Admin' },
                      { value: 'superadmin', label: 'Super Admin' },
                    ]}
                  />
                ),
              },
              {
                key: 'college',
                header: 'College',
                render: (r) => r.college?.name || 'Incoming Explorer',
              },
              {
                key: 'status',
                header: 'Status',
                render: (r) => (
                  <Badge variant={r.isActive ? 'success' : 'danger'}>
                    {r.isActive ? 'Active' : 'Suspended'}
                  </Badge>
                ),
              },
              {
                key: 'active',
                header: 'Access',
                render: (r) => (
                  <Button
                    size="sm"
                    variant={r.isActive ? 'danger' : 'outline'}
                    onClick={() => {
                      setConfirmUserModal(r);
                      setSuspensionReason(r.suspensionReason || '');
                    }}
                  >
                    {r.isActive ? 'Suspend' : 'Reactivate'}
                  </Button>
                ),
              },
            ]}
          />
          {usersResponse?.pagination && (
            <Pagination pagination={usersResponse.pagination} onPageChange={setUserPage} />
          )}
        </div>
      )}

      {tab === 'analytics' && <SuperadminOverviewTab />}

      <Modal
        open={Boolean(confirmUserModal)}
        onClose={() => setConfirmUserModal(null)}
        title={confirmUserModal?.isActive ? 'Confirm User Suspension' : 'Confirm User Reactivation'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!confirmUserModal) return;
            toggleUserMutation.mutate({
              id: confirmUserModal.id,
              isActive: !confirmUserModal.isActive,
              suspensionReason,
            });
          }}
          className="space-y-4"
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {confirmUserModal?.isActive
              ? `Suspend access for ${confirmUserModal?.name} (${confirmUserModal?.email})? They will no longer be able to sign in.`
              : `Restore platform access for ${confirmUserModal?.name} (${confirmUserModal?.email})?`}
          </p>
          {confirmUserModal?.isActive && (
            <Input
              label="Suspension reason (recorded in audit log)"
              value={suspensionReason}
              onChange={(e) => setSuspensionReason(e.target.value)}
              placeholder="Policy compliance review"
            />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmUserModal(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={confirmUserModal?.isActive ? 'danger' : 'primary'}
              loading={toggleUserMutation.isPending}
            >
              Confirm {confirmUserModal?.isActive ? 'Suspend' : 'Reactivate'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modals */}
      <Modal open={collegeModalOpen} onClose={() => setCollegeModalOpen(false)} title="Onboard Approved College">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCollegeMutation.mutate(collegeForm);
          }}
          className="space-y-4"
        >
          <Input
            label="College name"
            required
            value={collegeForm.name}
            onChange={(e) => setCollegeForm({ ...collegeForm, name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Short code"
              required
              placeholder="MITB"
              value={collegeForm.code}
              onChange={(e) => setCollegeForm({ ...collegeForm, code: e.target.value })}
            />
            <Select
              label="Type"
              value={collegeForm.collegeType}
              onChange={(e) => setCollegeForm({ ...collegeForm, collegeType: e.target.value })}
              options={[
                { value: 'Engineering College', label: 'Engineering College' },
                { value: 'IIT', label: 'IIT' },
                { value: 'NIT', label: 'NIT' },
                { value: 'IIIT', label: 'IIIT' },
                { value: 'Public University', label: 'Public University' },
                { value: 'Private University', label: 'Private University' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="City"
              value={collegeForm.city}
              onChange={(e) => setCollegeForm({ ...collegeForm, city: e.target.value })}
            />
            <Input
              label="State"
              value={collegeForm.state}
              onChange={(e) => setCollegeForm({ ...collegeForm, state: e.target.value })}
            />
          </div>
          <Input
            label="Official Website"
            value={collegeForm.website}
            onChange={(e) => setCollegeForm({ ...collegeForm, website: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCollegeModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createCollegeMutation.isPending}>
              Create College
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={adminModalOpen} onClose={() => setAdminModalOpen(false)} title="Create College Admin">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAdminMutation.mutate(adminForm);
          }}
          className="space-y-4"
        >
          <Select
            label="College"
            required
            placeholder="Select college"
            value={adminForm.collegeId}
            onChange={(e) => setAdminForm({ ...adminForm, collegeId: e.target.value })}
            options={colleges.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))}
          />
          <Input
            label="Officer name"
            required
            value={adminForm.name}
            onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
          />
          <Input
            label="Email"
            type="email"
            required
            value={adminForm.email}
            onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
          />
          <Input
            label="Temporary password"
            type="password"
            required
            value={adminForm.password}
            onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAdminModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createAdminMutation.isPending}>
              Create Officer
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={companyModalOpen}
        onClose={() => {
          setCompanyModalOpen(false);
          resetCompanyForm();
        }}
        title={editingCompanyId ? 'Edit Company Details' : 'Add Genuine Company to Directory'}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveCompanyMutation.mutate(companyForm);
          }}
          className="space-y-3"
        >
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Company Name"
              required
              value={companyForm.name}
              onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
            />
            <Input
              label="Primary Industry"
              value={companyForm.primaryCategory}
              onChange={(e) =>
                setCompanyForm({ ...companyForm, primaryCategory: e.target.value, industry: e.target.value })
              }
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Official Website"
              placeholder="https://www.company.com"
              value={companyForm.website}
              onChange={(e) => setCompanyForm({ ...companyForm, website: e.target.value })}
            />
            <Input
              label="Domain (e.g., company.com)"
              value={companyForm.domain}
              onChange={(e) => setCompanyForm({ ...companyForm, domain: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Careers Page URL"
              value={companyForm.careersUrl}
              onChange={(e) => setCompanyForm({ ...companyForm, careersUrl: e.target.value })}
            />
            <Input
              label="LinkedIn Company Page"
              value={companyForm.linkedinUrl}
              onChange={(e) => setCompanyForm({ ...companyForm, linkedinUrl: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <Input
              label="Headquarters"
              value={companyForm.headquarters}
              onChange={(e) => setCompanyForm({ ...companyForm, headquarters: e.target.value })}
            />
            <Input
              label="Country"
              value={companyForm.country}
              onChange={(e) => setCompanyForm({ ...companyForm, country: e.target.value })}
            />
            <Input
              label="Official Logo URL"
              value={companyForm.logoUrl}
              onChange={(e) => setCompanyForm({ ...companyForm, logoUrl: e.target.value })}
            />
          </div>
          <Input
            label="Short Description"
            value={companyForm.shortDescription}
            onChange={(e) => setCompanyForm({ ...companyForm, shortDescription: e.target.value })}
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <Select
              label="Data Classification"
              value={companyForm.dataClassification}
              onChange={(e) => setCompanyForm({ ...companyForm, dataClassification: e.target.value })}
              options={[
                { value: 'officially_verified', label: 'Officially Verified' },
                { value: 'admin_added', label: 'Admin Added' },
                { value: 'source_imported', label: 'Source Imported' },
                { value: 'demo_data', label: 'Demo Data' },
              ]}
            />
            <Select
              label="Verification Status"
              value={companyForm.verificationStatus}
              onChange={(e) => setCompanyForm({ ...companyForm, verificationStatus: e.target.value })}
              options={[
                { value: 'VERIFIED', label: 'Verified' },
                { value: 'PENDING', label: 'Pending' },
                { value: 'REJECTED', label: 'Rejected' },
                { value: 'UNVERIFIED', label: 'Unverified' },
              ]}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setCompanyModalOpen(false);
                resetCompanyForm();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saveCompanyMutation.isPending}>
              {editingCompanyId ? 'Update Company' : 'Save Company'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={companyDupModalOpen}
        onClose={() => setCompanyDupModalOpen(false)}
        title="Duplicate Company Review"
        size="lg"
      >
        <div className="space-y-4">
          {companyDuplicates.length === 0 ? (
            <p className="text-sm text-slate-500">
              No duplicate company records detected across domains or normalized names.
            </p>
          ) : (
            companyDuplicates.map((group) => (
              <div
                key={`${group.matchType}-${group.matchKey}`}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs"
              >
                <p className="font-bold">
                  Matched by {group.matchType}: <span className="text-indigo-500">{group.matchKey}</span>
                </p>
                {group.companies.map((rec, idx) => (
                  <div key={rec.id} className="flex items-center justify-between gap-2">
                    <span>
                      {rec.name} ({rec.domain || 'no domain'}) &bull;{' '}
                      {(rec.dataClassification || 'admin_added').replace(/_/g, ' ')}
                    </span>
                    {idx > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={mergeCompanyMutation.isPending}
                        onClick={() =>
                          mergeCompanyMutation.mutate({
                            keepId: group.companies[0].id,
                            mergeId: rec.id,
                          })
                        }
                      >
                        Merge into First
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </Modal>

      <Modal open={dupModalOpen} onClose={() => setDupModalOpen(false)} title="Duplicate College Review" size="lg">
        <div className="space-y-4">
          {duplicateGroups.length === 0 ? (
            <p className="text-sm text-[#82715D]">
              No duplicate college records detected across normalized institutional names.
            </p>
          ) : (
            duplicateGroups.map((group) => (
              <div
                key={group.normalizedKey}
                className="rounded-xl border border-[#D5C4A1]/20 p-4 space-y-2 text-xs"
              >
                <p className="font-bold text-[#D5C4A1]">Key: {group.normalizedKey}</p>
                {group.records.map((rec, idx) => (
                  <div key={rec.id} className="flex items-center justify-between gap-2">
                    <span>
                      {rec.name} ({rec.code}) — {rec.dataOrigin}
                    </span>
                    {idx > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          mergeDuplicateMutation.mutate({
                            keepId: group.records[0].id,
                            mergeId: rec.id,
                          })
                        }
                      >
                        Merge into First
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </Modal>

      <Modal open={assessModalOpen} onClose={() => setAssessModalOpen(false)} title="Publish Global Practice Assessment">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAssessmentMutation.mutate({
              title: assessForm.title,
              category: assessForm.category,
              durationMinutes: Number(assessForm.durationMinutes),
              questions: [
                {
                  prompt: assessForm.qPrompt,
                  type: 'mcq',
                  options: [assessForm.qOptA, assessForm.qOptB].filter(Boolean),
                  correctAnswer: assessForm.qCorrect,
                  marks: 10,
                },
              ],
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Title"
            required
            value={assessForm.title}
            onChange={(e) => setAssessForm({ ...assessForm, title: e.target.value })}
          />
          <Select
            label="Category"
            value={assessForm.category}
            onChange={(e) => setAssessForm({ ...assessForm, category: e.target.value })}
            options={[
              { value: 'technical', label: 'Technical' },
              { value: 'aptitude', label: 'Aptitude' },
              { value: 'coding', label: 'Coding' },
            ]}
          />
          <Input
            label="Question Prompt"
            required
            value={assessForm.qPrompt}
            onChange={(e) => setAssessForm({ ...assessForm, qPrompt: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Option A"
              value={assessForm.qOptA}
              onChange={(e) => setAssessForm({ ...assessForm, qOptA: e.target.value })}
            />
            <Input
              label="Option B"
              value={assessForm.qOptB}
              onChange={(e) => setAssessForm({ ...assessForm, qOptB: e.target.value })}
            />
          </div>
          <Input
            label="Correct Answer"
            required
            value={assessForm.qCorrect}
            onChange={(e) => setAssessForm({ ...assessForm, qCorrect: e.target.value })}
          />
          <Button type="submit" loading={createAssessmentMutation.isPending}>
            Publish Global Assessment
          </Button>
        </form>
      </Modal>
    </div>
  );
}
