import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Briefcase,
  Calendar,
  Download,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Drawer,
  EmptyState,
  Input,
  Modal,
  Pagination,
  Select,
  SkeletonCard,
  Stat,
  Tabs,
  useToast,
} from '@/components/ui';
import CountUp from '@/components/reactbits/CountUp';

const KANBAN_COLUMNS = [
  { id: 'applied', label: 'Applied', badge: 'primary' },
  { id: 'assessment', label: 'Assessment', badge: 'violet' },
  { id: 'technical', label: 'Technical', badge: 'amber' },
  { id: 'hr', label: 'HR', badge: 'warning' },
  { id: 'selected', label: 'Selected', badge: 'success' },
  { id: 'rejected', label: 'Rejected', badge: 'danger' },
];

export function DrivesPage() {
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('kanban');
  const [drivesPage, setDrivesPage] = useState(1);
  const [driveStatus, setDriveStatus] = useState('all');
  const [selectedApp, setSelectedApp] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [draggedId, setDraggedId] = useState(null);

  const [newAppForm, setNewAppForm] = useState({
    companyName: '',
    role: '',
    packageLpa: '12',
    status: 'applied',
    nextRoundDate: '',
    notes: '',
  });

  const [detailForm, setDetailForm] = useState({
    status: 'applied',
    currentRound: '',
    nextRoundDate: '',
    reminderAt: '',
    notes: '',
    roundOutcomesText: '',
  });

  const {
    data: trackerData,
    isLoading: loadingApps,
    isError: errorApps,
    refetch: refetchApps,
  } = useQuery({
    queryKey: ['applications-tracker'],
    queryFn: async () => {
      const { data } = await api.get('/applications', { params: { limit: 100 } });
      return data.data;
    },
  });

  const {
    data: drivesData,
    isLoading: loadingDrives,
    isError: errorDrives,
    refetch: refetchDrives,
  } = useQuery({
    queryKey: ['drives', drivesPage, driveStatus],
    queryFn: async () => {
      const { data } = await api.get('/drives', {
        params: { page: drivesPage, limit: 6, status: driveStatus },
      });
      return data.data;
    },
  });

  const applyDriveMutation = useMutation({
    mutationFn: (id) => api.post(`/drives/${id}/apply`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drives'] });
      queryClient.invalidateQueries({ queryKey: ['applications-tracker'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: 'Applied & added to Kanban!', type: 'success' });
    },
    onError: (err) => toast({ title: 'Action failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const createAppMutation = useMutation({
    mutationFn: (payload) => api.post('/applications', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications-tracker'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setAddModalOpen(false);
      setNewAppForm({
        companyName: '',
        role: '',
        packageLpa: '12',
        status: 'applied',
        nextRoundDate: '',
        notes: '',
      });
      toast({ title: 'Application added to Kanban', type: 'success' });
    },
    onError: (err) => toast({ title: 'Could not add', description: getApiErrorMessage(err), type: 'error' }),
  });

  const updateAppMutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/applications/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications-tracker'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deleteAppMutation = useMutation({
    mutationFn: (id) => api.delete(`/applications/${id}`),
    onSuccess: () => {
      setSelectedApp(null);
      queryClient.invalidateQueries({ queryKey: ['applications-tracker'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: 'Application removed', type: 'info' });
    },
    onError: (err) => toast({ title: 'Remove failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const handleExportCsv = async () => {
    try {
      const response = await api.get('/applications/export.csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ascendra-applications.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: 'Export failed', description: getApiErrorMessage(err), type: 'error' });
    }
  };

  const openDetailDrawer = (app) => {
    setSelectedApp(app);
    setDetailForm({
      status: app.stage || 'applied',
      currentRound: app.currentRound || '',
      nextRoundDate: app.nextRoundDate ? new Date(app.nextRoundDate).toISOString().slice(0, 10) : '',
      reminderAt: app.reminderAt ? new Date(app.reminderAt).toISOString().slice(0, 10) : '',
      notes: app.notes || '',
      roundOutcomesText: (app.roundOutcomes || [])
        .map((r) => `${r.roundName}:${r.outcome}`)
        .join(', '),
    });
  };

  const applications = trackerData?.items || [];
  const funnel = trackerData?.funnel || {
    total: 0,
    interviews: 0,
    offers: 0,
    rejections: 0,
    stages: [],
  };
  const drives = drivesData?.items || [];
  const drivesPagination = drivesData?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Applications & Campus Drives</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track every round across {user?.college?.name} drives and external applications.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
          <Button size="sm" onClick={() => setAddModalOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Application
          </Button>
        </div>
      </div>

      {/* Funnel Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Total Applications" value={<CountUp to={funnel.total} />} icon={Briefcase} />
        <Stat label="Active Interviews" value={<CountUp to={funnel.interviews} />} />
        <Stat label="Offers Selected" value={<CountUp to={funnel.offers} />} badge="Offers" badgeVariant="success" />
        <Stat label="Rejections" value={<CountUp to={funnel.rejections} />} />
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'kanban', label: 'Kanban Board' },
          { id: 'funnel', label: 'Conversion Funnel' },
          { id: 'drives', label: 'Campus Drives' },
        ]}
      />

      {tab === 'kanban' && (
        <>
          {loadingApps ? (
            <SkeletonCard />
          ) : errorApps ? (
            <EmptyState title="Could not load applications" actionLabel="Retry" onAction={() => refetchApps()} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4">
              {KANBAN_COLUMNS.map((col) => {
                const colApps = applications.filter((a) => a.stage === col.id);
                return (
                  <div
                    key={col.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (!draggedId) return;
                      updateAppMutation.mutate({
                        id: draggedId,
                        payload: { status: col.id, currentRound: col.label },
                      });
                      setDraggedId(null);
                    }}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-3 min-h-[260px]"
                  >
                    <div className="flex items-center justify-between px-1">
                      <Badge variant={col.badge}>{col.label}</Badge>
                      <span className="text-xs font-bold text-slate-500">{colApps.length}</span>
                    </div>

                    <div className="space-y-2.5">
                      {colApps.length === 0 ? (
                        <p className="text-[11px] text-slate-400 text-center py-6">
                          Drag cards here
                        </p>
                      ) : (
                        colApps.map((app) => (
                          <div
                            key={app.id}
                            draggable
                            onDragStart={() => setDraggedId(app.id)}
                            onClick={() => openDetailDrawer(app)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') openDetailDrawer(app);
                            }}
                            className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm hover:border-indigo-400 transition-colors space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <p className="text-xs font-bold leading-snug">{app.companyDisplay}</p>
                              {app.isSample && <Badge variant="amber">SAMPLE</Badge>}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {app.roleDisplay}
                            </p>
                            {app.packageDisplay > 0 && (
                              <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                                {app.packageDisplay} LPA
                              </p>
                            )}
                            {app.nextRoundDate && (
                              <p className="text-[10px] text-amber-600 dark:text-amber-400">
                                Next: {new Date(app.nextRoundDate).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'funnel' && (
        <Card>
          <CardHeader>
            <CardTitle>Application Stage Conversion Funnel</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnel.stages}>
                <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="stage" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {tab === 'drives' && (
        <div className="space-y-4">
          <div className="w-48">
            <Select
              aria-label="Filter drives by status"
              value={driveStatus}
              onChange={(e) => {
                setDriveStatus(e.target.value);
                setDrivesPage(1);
              }}
              options={[
                { value: 'all', label: 'All Drives' },
                { value: 'open', label: 'Open Now' },
                { value: 'upcoming', label: 'Upcoming' },
              ]}
            />
          </div>

          {loadingDrives ? (
            <SkeletonCard />
          ) : errorDrives ? (
            <EmptyState title="Could not load drives" actionLabel="Retry" onAction={() => refetchDrives()} />
          ) : drives.length === 0 ? (
            <EmptyState icon={Briefcase} title="No campus drives found" />
          ) : (
            <>
              <div className="grid md:grid-cols-2 gap-4">
                {drives.map((drive) => (
                  <Card key={drive.id}>
                    <CardContent className="p-6 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap gap-1.5">
                            <Badge variant="primary">{drive.companyId?.name || 'Company'}</Badge>
                            {drive.isSample && <Badge variant="amber">Sample data</Badge>}
                          </div>
                          <h2 className="text-lg font-bold mt-2">{drive.title}</h2>
                          <p className="text-xs text-slate-500">{drive.role}</p>
                        </div>
                        <span className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                          {drive.packageLpa} LPA
                        </span>
                      </div>
                      <div className="flex gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {drive.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          Min CGPA: {drive.eligibility?.minCgpa ?? 6.5}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        {drive.myApplication ? (
                          <Badge variant="success">Tracked: {drive.myApplication.status}</Badge>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => applyDriveMutation.mutate(drive.id)}
                            loading={applyDriveMutation.isPending}
                          >
                            Apply & Track in Kanban
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Pagination pagination={drivesPagination} onPageChange={setDrivesPage} />
            </>
          )}
        </div>
      )}

      {/* Application Detail Drawer */}
      <Drawer
        open={Boolean(selectedApp)}
        onClose={() => setSelectedApp(null)}
        title={selectedApp ? `${selectedApp.companyDisplay} — ${selectedApp.roleDisplay}` : ''}
      >
        {selectedApp && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const roundOutcomes = detailForm.roundOutcomesText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .map((entry) => {
                  const [roundName, outcome = 'pending'] = entry.split(':').map((p) => p.trim());
                  return {
                    roundName,
                    outcome: ['pending', 'cleared', 'failed'].includes(outcome) ? outcome : 'pending',
                  };
                });

              updateAppMutation.mutate(
                {
                  id: selectedApp.id,
                  payload: {
                    status: detailForm.status,
                    currentRound: detailForm.currentRound,
                    nextRoundDate: detailForm.nextRoundDate || null,
                    reminderAt: detailForm.reminderAt || null,
                    notes: detailForm.notes,
                    roundOutcomes,
                  },
                },
                {
                  onSuccess: () => {
                    setSelectedApp(null);
                    toast({ title: 'Application updated', type: 'success' });
                  },
                }
              );
            }}
            className="space-y-4"
          >
            <Select
              label="Kanban Stage"
              value={detailForm.status}
              onChange={(e) => setDetailForm({ ...detailForm, status: e.target.value })}
              options={KANBAN_COLUMNS.map((c) => ({ value: c.id, label: c.label }))}
            />
            <Input
              label="Current round"
              value={detailForm.currentRound}
              onChange={(e) => setDetailForm({ ...detailForm, currentRound: e.target.value })}
            />
            <Input
              label="Next round date"
              type="date"
              value={detailForm.nextRoundDate}
              onChange={(e) => setDetailForm({ ...detailForm, nextRoundDate: e.target.value })}
            />
            <Input
              label="Reminder notification date"
              type="date"
              value={detailForm.reminderAt}
              onChange={(e) => setDetailForm({ ...detailForm, reminderAt: e.target.value })}
            />
            <Input
              label="Round outcomes (e.g. OA:cleared, Tech1:pending)"
              value={detailForm.roundOutcomesText}
              onChange={(e) => setDetailForm({ ...detailForm, roundOutcomesText: e.target.value })}
            />
            <div className="space-y-1.5">
              <label htmlFor="app-notes" className="block text-sm font-medium">
                Prep notes
              </label>
              <textarea
                id="app-notes"
                rows={3}
                value={detailForm.notes}
                onChange={(e) => setDetailForm({ ...detailForm, notes: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => deleteAppMutation.mutate(selectedApp.id)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete
              </Button>
              <Button type="submit" loading={updateAppMutation.isPending}>
                Save Details
              </Button>
            </div>
          </form>
        )}
      </Drawer>

      {/* Add Application Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Track New Application"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAppMutation.mutate(newAppForm);
          }}
          className="space-y-4"
        >
          <Input
            label="Company name"
            required
            value={newAppForm.companyName}
            onChange={(e) => setNewAppForm({ ...newAppForm, companyName: e.target.value })}
          />
          <Input
            label="Role"
            required
            value={newAppForm.role}
            onChange={(e) => setNewAppForm({ ...newAppForm, role: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Package (LPA)"
              type="number"
              value={newAppForm.packageLpa}
              onChange={(e) => setNewAppForm({ ...newAppForm, packageLpa: e.target.value })}
            />
            <Select
              label="Stage"
              value={newAppForm.status}
              onChange={(e) => setNewAppForm({ ...newAppForm, status: e.target.value })}
              options={KANBAN_COLUMNS.map((c) => ({ value: c.id, label: c.label }))}
            />
          </div>
          <Input
            label="Next round date (optional)"
            type="date"
            value={newAppForm.nextRoundDate}
            onChange={(e) => setNewAppForm({ ...newAppForm, nextRoundDate: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createAppMutation.isPending}>
              Add to Board
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
