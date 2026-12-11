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
  Stat,
  Table,
  Tabs,
  useToast,
} from '@/components/ui';

export function SuperadminCollegesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('colleges');
  const [page, setPage] = useState(1);
  const [collegeSearch, setCollegeSearch] = useState('');
  const [originFilter, setOriginFilter] = useState('all');
  const [dupModalOpen, setDupModalOpen] = useState(false);
  const [collegeModalOpen, setCollegeModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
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
    domain: '',
    website: '',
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
    queryKey: ['superadmin-colleges', page, collegeSearch, originFilter],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/colleges', {
        params: {
          page,
          limit: 12,
          search: collegeSearch || undefined,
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

  const { data: companiesData } = useQuery({
    queryKey: ['superadmin-companies'],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/companies');
      return res.data.items;
    },
    enabled: tab === 'companies',
  });

  const { data: globalAssessments = [] } = useQuery({
    queryKey: ['superadmin-assessments'],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/assessments');
      return res.data;
    },
    enabled: tab === 'assessments',
  });

  const { data: usersData } = useQuery({
    queryKey: ['superadmin-users'],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/users');
      return res.data.items;
    },
    enabled: tab === 'users',
  });

  const { data: analyticsData } = useQuery({
    queryKey: ['superadmin-analytics'],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/analytics');
      return res.data;
    },
    enabled: tab === 'analytics',
  });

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

  const createCompanyMutation = useMutation({
    mutationFn: (payload) => api.post('/superadmin/companies', payload),
    onSuccess: () => {
      setCompanyModalOpen(false);
      setCompanyForm({ name: '', primaryCategory: 'Technology', domain: '', website: '' });
      queryClient.invalidateQueries({ queryKey: ['superadmin-companies'] });
      toast({ title: 'Company added to directory', type: 'success' });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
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
    mutationFn: ({ id, isActive }) => api.patch(`/superadmin/users/${id}`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-users'] });
      toast({ title: 'User status updated', type: 'success' });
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
          { id: 'colleges', label: 'Colleges & Admins', icon: Building2 },
          { id: 'companies', label: 'Company Directory', icon: ShieldCheck },
          { id: 'assessments', label: 'Global Assessments', icon: ClipboardCheck },
          { id: 'users', label: 'Users & Access', icon: Users },
          { id: 'analytics', label: 'Analytics & Moderation', icon: BarChart3 },
        ]}
      />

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
          <div className="flex justify-end">
            <Button onClick={() => setCompanyModalOpen(true)}>
              <Plus className="h-4 w-4" /> Add Employer
            </Button>
          </div>
          <Table
            data={companiesData || []}
            columns={[
              { key: 'name', header: 'Company' },
              { key: 'primaryCategory', header: 'Industry' },
              { key: 'domain', header: 'Domain' },
              {
                key: 'verificationStatus',
                header: 'Status',
                render: (row) => <Badge variant="success">{row.verificationStatus || 'VERIFIED'}</Badge>,
              },
            ]}
          />
        </div>
      )}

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
        <Table
          data={usersData || []}
          columns={[
            { key: 'name', header: 'Name' },
            { key: 'email', header: 'Email' },
            { key: 'role', header: 'Category / Role', render: (r) => <Badge variant="amber">{r.role}</Badge> },
            { key: 'college', header: 'College', render: (r) => r.college?.name || 'Incoming Explorer' },
            {
              key: 'active',
              header: 'Access',
              render: (r) => (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleUserMutation.mutate({ id: r.id, isActive: !r.isActive })}
                >
                  {r.isActive ? 'Active' : 'Suspended'}
                </Button>
              ),
            },
          ]}
        />
      )}

      {tab === 'analytics' && analyticsData && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-4 gap-4">
            <Stat label="Colleges" value={analyticsData.totals?.collegesCount || 0} />
            <Stat label="Employers" value={analyticsData.totals?.companiesCount || 0} />
            <Stat label="Verified Records" value={analyticsData.totals?.recordsCount || 0} />
            <Stat label="Community Posts" value={analyticsData.totals?.postsCount || 0} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Community Content Moderation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {analyticsData.recentPosts?.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D5C4A1]/15 p-3 text-xs"
                >
                  <div>
                    <p className="font-bold">{p.title}</p>
                    <p className="text-[#82715D]">
                      By {p.author?.name || 'Member'} • Status: {p.moderationStatus}
                    </p>
                  </div>
                  <div className="flex gap-2">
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
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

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

      <Modal open={companyModalOpen} onClose={() => setCompanyModalOpen(false)} title="Add Employer to Directory">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCompanyMutation.mutate(companyForm);
          }}
          className="space-y-4"
        >
          <Input
            label="Company Name"
            required
            value={companyForm.name}
            onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
          />
          <Input
            label="Industry / Category"
            value={companyForm.primaryCategory}
            onChange={(e) => setCompanyForm({ ...companyForm, primaryCategory: e.target.value })}
          />
          <Input
            label="Domain (for logo, e.g., stripe.com)"
            value={companyForm.domain}
            onChange={(e) => setCompanyForm({ ...companyForm, domain: e.target.value })}
          />
          <Button type="submit" loading={createCompanyMutation.isPending}>
            Save Employer
          </Button>
        </form>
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
