import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, GraduationCap, Search, Users } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Pagination,
  Select,
  SkeletonCard,
  Table,
  useToast,
} from '@/components/ui';

export async function triggerAdminExportDownload(url, filename) {
  const res = await api.get(url, { responseType: 'blob' });
  const blobUrl = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(blobUrl);
}

export function CollegeStudentsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [degree, setDegree] = useState('all');
  const [admissionYear, setAdmissionYear] = useState('all');
  const [graduationYear, setGraduationYear] = useState('all');
  const [academicYear] = useState('all');
  const [sort, setSort] = useState('newest');

  const { data, isLoading } = useQuery({
    queryKey: [
      'admin-students',
      page,
      search,
      department,
      degree,
      admissionYear,
      graduationYear,
      academicYear,
      sort,
    ],
    queryFn: async () => {
      const { data: res } = await api.get('/admin/students', {
        params: {
          page,
          limit: 15,
          search: search || undefined,
          department,
          degree,
          admissionYear,
          graduationYear,
          currentAcademicYear: academicYear,
          sort,
        },
      });
      return res.data;
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/admin/users/${id}/status`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-students'] });
      toast({ title: 'Student status updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const facets = data?.facets || {};
  const students = data?.items || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-indigo-500" aria-hidden="true" />
          <h2 className="text-lg font-extrabold">College Student Directory</h2>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => triggerAdminExportDownload('/admin/reports/student_registration?format=csv', 'college-students.csv')}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => triggerAdminExportDownload('/admin/reports/student_registration?format=xlsx', 'college-students.xlsx')}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Export XLSX
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <Input
            aria-label="Search students by name or email"
            placeholder="Search name or email..."
            leftIcon={Search}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label="Filter by department"
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Departments' },
              ...(facets.departments || []).map((d) => ({ value: d, label: d })),
            ]}
          />
          <Select
            aria-label="Filter by degree"
            value={degree}
            onChange={(e) => {
              setDegree(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Degrees' },
              ...(facets.degrees || []).map((d) => ({ value: d, label: d })),
            ]}
          />
          <Select
            aria-label="Filter by admission year"
            value={admissionYear}
            onChange={(e) => {
              setAdmissionYear(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Admission Year' },
              ...(facets.admissionYears || []).map((y) => ({ value: String(y), label: String(y) })),
            ]}
          />
          <Select
            aria-label="Filter by graduation year"
            value={graduationYear}
            onChange={(e) => {
              setGraduationYear(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Graduation Year' },
              ...(facets.graduationYears || []).map((y) => ({ value: String(y), label: String(y) })),
            ]}
          />
          <Select
            aria-label="Sort students"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            options={[
              { value: 'newest', label: 'Newest Registered' },
              { value: 'name_asc', label: 'Name: A to Z' },
              { value: 'readiness_desc', label: 'Readiness Score' },
              { value: 'grad_year_asc', label: 'Graduation Year' },
            ]}
          />
        </CardContent>
      </Card>

      {isLoading ? (
        <SkeletonCard />
      ) : students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students match your filters"
          description="Only verified students enrolled in your college appear in this directory."
        />
      ) : (
        <>
          <Table
            data={students}
            columns={[
              {
                key: 'name',
                header: 'Student',
                render: (row) => (
                  <div>
                    <p className="font-semibold">{row.name}</p>
                    <p className="text-xs text-slate-500">{row.email}</p>
                  </div>
                ),
              },
              {
                key: 'department',
                header: 'Programme & Batch',
                render: (row) => (
                  <div className="text-xs">
                    <p className="font-medium">
                      {row.degree || 'B.Tech'} &bull; {row.department || 'Not Available'}
                    </p>
                    <p className="text-slate-500">
                      {row.admissionYear ? `Admitted ${row.admissionYear}` : ''}
                      {row.graduationYear ? ` • Batch ${row.graduationYear}` : ''}
                      {row.currentAcademicYear ? ` • ${row.currentAcademicYear}` : ''}
                    </p>
                  </div>
                ),
              },
              {
                key: 'readinessScore',
                header: 'Readiness',
                render: (row) => (
                  <Badge variant={row.readinessScore >= 70 ? 'success' : 'primary'}>
                    {row.readinessScore ?? 0}%
                  </Badge>
                ),
              },
              {
                key: 'isActive',
                header: 'Status',
                render: (row) => (
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant={row.isActive ? 'success' : 'danger'}>
                      {row.isActive ? 'Active' : 'Suspended'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        toggleStatusMutation.mutate({ id: row.id, isActive: !row.isActive })
                      }
                    >
                      {row.isActive ? 'Suspend' : 'Activate'}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
          <Pagination pagination={data?.pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

export function CollegeAlumniTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [graduationYear, setGraduationYear] = useState('all');
  const [openToMentor, setOpenToMentor] = useState('all');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-alumni', page, search, department, graduationYear, openToMentor],
    queryFn: async () => {
      const { data: res } = await api.get('/admin/alumni', {
        params: {
          page,
          limit: 15,
          search: search || undefined,
          department,
          graduationYear,
          openToMentor,
        },
      });
      return res.data;
    },
  });

  const verifyAlumniMutation = useMutation({
    mutationFn: ({ id, alumniVerified }) => api.patch(`/admin/alumni/${id}/verify`, { alumniVerified }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-alumni'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
      toast({ title: 'Alumni verification status updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const alumni = data?.items || [];
  const facets = data?.facets || {};

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-amber-500" aria-hidden="true" />
          <h2 className="text-lg font-extrabold">Alumni Management & Mentors</h2>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => triggerAdminExportDownload('/admin/reports/alumni?format=csv', 'college-alumni.csv')}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => triggerAdminExportDownload('/admin/reports/alumni?format=xlsx', 'college-alumni.xlsx')}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Export XLSX
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            aria-label="Search alumni"
            placeholder="Search name, company, role..."
            leftIcon={Search}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label="Filter alumni by department"
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Departments' },
              ...(facets.departments || []).map((d) => ({ value: d, label: d })),
            ]}
          />
          <Select
            aria-label="Filter alumni by graduation year"
            value={graduationYear}
            onChange={(e) => {
              setGraduationYear(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Graduation Years' },
              ...(facets.graduationYears || []).map((y) => ({ value: String(y), label: String(y) })),
            ]}
          />
          <Select
            aria-label="Filter by mentorship status"
            value={openToMentor}
            onChange={(e) => {
              setOpenToMentor(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Mentorship Statuses' },
              { value: 'true', label: 'Willing to Mentor Students' },
            ]}
          />
        </CardContent>
      </Card>

      {isLoading ? (
        <SkeletonCard />
      ) : alumni.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No alumni match your filters"
          description="Graduated alumni belonging to your college will appear here."
        />
      ) : (
        <>
          <Table
            data={alumni}
            columns={[
              {
                key: 'name',
                header: 'Alumnus',
                render: (row) => (
                  <div>
                    <p className="font-semibold">{row.name}</p>
                    <p className="text-xs text-slate-500">
                      {row.department || 'Not Available'} &bull; Class of {row.graduationYear || 'N/A'}
                    </p>
                  </div>
                ),
              },
              {
                key: 'employment',
                header: 'Current Role (Alumni)',
                render: (row) => (
                  <div className="text-xs">
                    <p className="font-medium">{row.currentCompany || 'Not specified'}</p>
                    <p className="text-slate-500">{row.currentJobRole || ''}</p>
                  </div>
                ),
              },
              {
                key: 'contributions',
                header: 'Experiences & Mentor',
                render: (row) => (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <Badge variant="neutral">
                      {row.approvedExperiences}/{row.totalExperiences} stories approved
                    </Badge>
                    {row.isOpenToMentor && <Badge variant="amber">Mentor</Badge>}
                  </div>
                ),
              },
              {
                key: 'alumniVerified',
                header: 'Association Verification',
                render: (row) => (
                  <div className="flex items-center gap-2">
                    <Badge variant={row.alumniVerified ? 'success' : 'neutral'}>
                      {row.alumniVerified ? 'Verified Alumni' : 'Pending Verification'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        verifyAlumniMutation.mutate({
                          id: row.id,
                          alumniVerified: !row.alumniVerified,
                        })
                      }
                    >
                      {row.alumniVerified ? (
                        'Revoke'
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Verify
                        </>
                      )}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
          <Pagination pagination={data?.pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
