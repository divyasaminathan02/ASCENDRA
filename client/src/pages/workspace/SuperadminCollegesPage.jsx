import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, UserPlus } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Pagination,
  Select,
  SkeletonCard,
  Table,
  useToast,
} from '@/components/ui';

export function SuperadminCollegesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [collegeModalOpen, setCollegeModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [collegeForm, setCollegeForm] = useState({ name: '', code: '', city: '', state: '' });
  const [adminForm, setAdminForm] = useState({ collegeId: '', name: '', email: '', password: '' });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['superadmin-colleges', page],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/colleges', { params: { page, limit: 10 } });
      return res.data;
    },
  });

  const colleges = data?.items || [];
  const pagination = data?.pagination;

  const createCollegeMutation = useMutation({
    mutationFn: (payload) => api.post('/superadmin/colleges', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-colleges'] });
      setCollegeModalOpen(false);
      setCollegeForm({ name: '', code: '', city: '', state: '' });
      toast({ title: 'College onboarded', type: 'success' });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
  });

  const toggleCollegeMutation = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/superadmin/colleges/${id}`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-colleges'] });
      toast({ title: 'College status updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
  });

  const createAdminMutation = useMutation({
    mutationFn: (payload) => api.post('/superadmin/admins', payload),
    onSuccess: () => {
      setAdminModalOpen(false);
      setAdminForm({ collegeId: '', name: '', email: '', password: '' });
      queryClient.invalidateQueries({ queryKey: ['superadmin-colleges'] });
      toast({ title: 'Placement Officer added', type: 'success' });
    },
    onError: (err) => toast({ title: 'Error', description: getApiErrorMessage(err), type: 'error' }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Colleges & Placement Officers</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Onboard partner institutions and assign college-level admin accounts.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setAdminModalOpen(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add Placement Officer
          </Button>
          <Button onClick={() => setCollegeModalOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New College
          </Button>
        </div>
      </div>

      {isLoading ? (
        <SkeletonCard />
      ) : isError ? (
        <EmptyState title="Could not load colleges" actionLabel="Retry" onAction={() => refetch()} />
      ) : colleges.length === 0 ? (
        <EmptyState icon={Building2} title="No colleges onboarded yet" />
      ) : (
        <>
          <Table
            data={colleges}
            columns={[
              {
                key: 'name',
                header: 'College',
                render: (row) => (
                  <div className="flex items-center gap-2 font-semibold">
                    <span>{row.name}</span>
                    {row.isSample && <Badge variant="amber">SAMPLE</Badge>}
                  </div>
                ),
              },
              { key: 'code', header: 'Code', render: (row) => <Badge variant="primary">{row.code}</Badge> },
              {
                key: 'city',
                header: 'Location',
                render: (row) => `${row.city || ''}${row.state ? `, ${row.state}` : ''}`,
              },
              { key: 'usersCount', header: 'Users' },
              {
                key: 'status',
                header: 'Status',
                render: (row) => (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      toggleCollegeMutation.mutate({ id: row.id, isActive: !row.isActive })
                    }
                  >
                    {row.isActive ? 'Active' : 'Inactive'}
                  </Button>
                ),
              },
            ]}
          />
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <Modal open={collegeModalOpen} onClose={() => setCollegeModalOpen(false)} title="Onboard New College">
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
          <Input
            label="Short code"
            required
            placeholder="MITB"
            value={collegeForm.code}
            onChange={(e) => setCollegeForm({ ...collegeForm, code: e.target.value })}
          />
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

      <Modal open={adminModalOpen} onClose={() => setAdminModalOpen(false)} title="Create Placement Officer">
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
    </div>
  );
}
