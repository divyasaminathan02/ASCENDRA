import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  MessageSquareText,
  Save,
  Settings,
  ShieldCheck,
  UserCheck,
  XCircle,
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
  Stat,
  Table,
  useToast,
} from '@/components/ui';

export function SuperadminAdminsTab({ colleges = [], onOpenCreateAdmin }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activityAdmin, setActivityAdmin] = useState(null);
  const [reassignTarget, setReassignTarget] = useState(null);
  const [newCollegeId, setNewCollegeId] = useState('');

  const { data: admins = [] } = useQuery({
    queryKey: ['superadmin-admins'],
    queryFn: async () => {
      const { data } = await api.get('/superadmin/admins');
      return data.data.items;
    },
  });

  const { data: adminActivity = [] } = useQuery({
    queryKey: ['superadmin-admin-activity', activityAdmin?.id],
    queryFn: async () => {
      const { data } = await api.get(`/superadmin/admins/${activityAdmin.id}/activity`);
      return data.data;
    },
    enabled: Boolean(activityAdmin?.id),
  });

  const patchAdminMutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/superadmin/admins/${id}`, payload),
    onSuccess: () => {
      setReassignTarget(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-admins'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-audit-logs'] });
      toast({ title: 'College Admin updated', type: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-indigo-500" aria-hidden="true" />
          <h2 className="text-lg font-extrabold">College Administrators ({admins.length})</h2>
        </div>
        <Button onClick={onOpenCreateAdmin}>Create College Admin</Button>
      </div>

      <Table
        data={admins}
        columns={[
          {
            key: 'name',
            header: 'Officer',
            render: (row) => (
              <div>
                <p className="font-semibold">{row.name}</p>
                <p className="text-xs text-slate-500">{row.email}</p>
              </div>
            ),
          },
          {
            key: 'college',
            header: 'Authorized College',
            render: (row) => row.college?.name || 'Unassigned',
          },
          {
            key: 'isActive',
            header: 'Status',
            render: (row) => (
              <Badge variant={row.isActive ? 'success' : 'danger'}>
                {row.isActive ? 'Active' : 'Suspended'}
              </Badge>
            ),
          },
          {
            key: 'actions',
            header: 'Governance Actions',
            render: (row) => (
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    patchAdminMutation.mutate({ id: row.id, payload: { isActive: !row.isActive } })
                  }
                >
                  {row.isActive ? 'Deactivate' : 'Activate'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setReassignTarget(row);
                    setNewCollegeId(row.college?.id || '');
                  }}
                >
                  Change College
                </Button>
                <Button size="sm" variant="outline" onClick={() => setActivityAdmin(row)}>
                  Audit Activity
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    if (window.confirm(`Revoke College Admin privileges for ${row.name}?`)) {
                      patchAdminMutation.mutate({ id: row.id, payload: { revokeAccess: true } });
                    }
                  }}
                >
                  Revoke
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(reassignTarget)}
        onClose={() => setReassignTarget(null)}
        title={`Reassign College Admin — ${reassignTarget?.name || ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            patchAdminMutation.mutate({
              id: reassignTarget.id,
              payload: { collegeId: newCollegeId },
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Target Authorized College"
            value={newCollegeId}
            onChange={(e) => setNewCollegeId(e.target.value)}
            options={colleges.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReassignTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={patchAdminMutation.isPending}>
              Save Assignment
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(activityAdmin)}
        onClose={() => setActivityAdmin(null)}
        title={`Audit Activity — ${activityAdmin?.name || ''}`}
        size="lg"
      >
        <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
          {adminActivity.length === 0 ? (
            <p className="text-slate-500">No logged administrative actions for this officer yet.</p>
          ) : (
            adminActivity.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex justify-between gap-2"
              >
                <div>
                  <Badge variant="primary">{log.action}</Badge>
                  <p className="text-slate-500 mt-1">
                    Resource: {log.resourceType} {log.college?.name ? `• ${log.college.name}` : ''}
                  </p>
                </div>
                <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}

export function SuperadminExperiencesTab({ colleges = [] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modModal, setModModal] = useState(null);
  const [reason, setReason] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['superadmin-experiences', page, statusFilter, collegeFilter, search],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/experiences', {
        params: { page, limit: 12, status: statusFilter, collegeId: collegeFilter, search: search || undefined },
      });
      return res.data;
    },
  });

  const moderateMutation = useMutation({
    mutationFn: ({ id, action, note }) =>
      api.patch(`/superadmin/experiences/${id}/moderate`, { action, reason: note }),
    onSuccess: () => {
      setModModal(null);
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['superadmin-experiences'] });
      toast({ title: 'Experience moderation saved', type: 'success' });
    },
    onError: (err) => toast({ title: 'Moderation failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const items = data?.items || [];

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 grid sm:grid-cols-3 gap-3">
          <Input
            placeholder="Search company, role, tips..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select
            value={collegeFilter}
            onChange={(e) => {
              setCollegeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Colleges' },
              ...colleges.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'pending', label: 'Pending Review' },
              { value: 'reported', label: 'Reported Content' },
              { value: 'approved', label: 'Approved' },
              { value: 'correction_requested', label: 'Correction Requested' },
              { value: 'rejected', label: 'Rejected' },
            ]}
          />
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="p-6 text-sm text-slate-500">Loading interview experiences...</CardContent>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState icon={MessageSquareText} title="No interview experiences match filters" />
      ) : (
        <div className="space-y-3">
          {items.map((exp) => (
            <Card key={exp.id}>
              <CardContent className="p-4 flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-3xl text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{exp.companyName}</Badge>
                    <Badge variant="neutral">{exp.role}</Badge>
                    <Badge variant={exp.verificationStatus === 'approved' ? 'success' : exp.verificationStatus === 'rejected' ? 'danger' : 'amber'}>
                      {exp.verificationStatus}
                    </Badge>
                    {exp.reportsCount > 0 && <Badge variant="danger">{exp.reportsCount} report(s)</Badge>}
                    {exp.college?.name && <span className="text-slate-500">{exp.college.name}</span>}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 text-sm">{exp.tips}</p>
                  <p className="text-slate-400">
                    Author: {exp.author?.name} ({exp.author?.role}) &bull; Year {exp.year}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => {
                      setModModal({ exp, action: 'approve' });
                      setReason('Verified by Super Admin moderation');
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setModModal({ exp, action: 'request_correction' });
                      setReason('');
                    }}
                  >
                    Request Correction
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setModModal({ exp, action: 'reject' });
                      setReason('');
                    }}
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          <Pagination pagination={data?.pagination} onPageChange={setPage} />
        </div>
      )}

      <Modal
        open={Boolean(modModal)}
        onClose={() => setModModal(null)}
        title={`Moderation Decision (${modModal?.action?.replace(/_/g, ' ') || ''})`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            moderateMutation.mutate({ id: modModal.exp.id, action: modModal.action, note: reason });
          }}
          className="space-y-4"
        >
          <Input
            label="Moderation Note / Feedback"
            required={modModal?.action !== 'approve'}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Logged in reviewHistory and sent to author"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModModal(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={moderateMutation.isPending}>
              Confirm
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SuperadminAuditAndSettingsTab({ mode = 'audit', colleges: _colleges = [], onSwitchTab }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [auditPage, setAuditPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [resourceFilter, setResourceFilter] = useState('all');

  const { data: auditData } = useQuery({
    queryKey: ['superadmin-audit-logs', auditPage, actionFilter, resourceFilter],
    queryFn: async () => {
      const { data } = await api.get('/superadmin/audit-logs', {
        params: {
          page: auditPage,
          limit: 20,
          action: actionFilter || undefined,
          resourceType: resourceFilter,
        },
      });
      return data.data;
    },
    enabled: mode === 'audit',
  });

  const { data: notifData } = useQuery({
    queryKey: ['superadmin-notifications'],
    queryFn: async () => {
      const { data } = await api.get('/superadmin/notifications');
      return data.data;
    },
    enabled: mode === 'verification' || mode === 'notifications',
  });

  const { data: settingsData } = useQuery({
    queryKey: ['superadmin-settings'],
    queryFn: async () => {
      const { data } = await api.get('/superadmin/settings');
      return data.data;
    },
    enabled: mode === 'settings',
  });

  const [settingsForm, setSettingsForm] = useState({
    yearsText: '',
    degreesText: '',
    deptsText: '',
    industriesText: '',
    registrationOpen: true,
    allowIncomingStudentRegistration: true,
    allowAlumniRegistration: true,
    requirePlacementEvidence: true,
    suspensionPolicyNotes: '',
    announcementTitle: '',
    announcementMessage: '',
  });

  useEffect(() => {
    if (!settingsData) return;
    setSettingsForm((prev) => ({
      ...prev,
      yearsText: (settingsData.supportedAcademicYears || []).join(', '),
      degreesText: (settingsData.supportedDegrees || []).join(', '),
      deptsText: (settingsData.departmentCategories || []).join(', '),
      industriesText: (settingsData.industryCategories || []).join(', '),
      registrationOpen: settingsData.registrationOpen ?? true,
      allowIncomingStudentRegistration: settingsData.allowIncomingStudentRegistration ?? true,
      allowAlumniRegistration: settingsData.allowAlumniRegistration ?? true,
      requirePlacementEvidence: settingsData.requirePlacementEvidence ?? true,
      suspensionPolicyNotes: settingsData.suspensionPolicyNotes || '',
    }));
  }, [settingsData]);

  const saveSettingsMutation = useMutation({
    mutationFn: (payload) => api.patch('/superadmin/settings', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-settings'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-audit-logs'] });
      toast({ title: 'Platform configuration saved cleanly', type: 'success' });
    },
    onError: (err) => toast({ title: 'Save failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  if (mode === 'verification') {
    const att = notifData?.pendingAttention || {};
    return (
      <div className="space-y-5">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat label="Pending Colleges" value={att.pendingColleges ?? 0} />
          <Stat label="Pending Companies" value={att.pendingCompanies ?? 0} />
          <Stat label="Pending Placements" value={att.pendingPlacements ?? 0} />
          <Stat label="Reported Experiences" value={att.reportedExperiences ?? 0} />
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-500" />
              Verification & Governance Queues
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => onSwitchTab('colleges')}>
              Review Colleges
            </Button>
            <Button variant="outline" onClick={() => onSwitchTab('companies')}>
              Review Companies
            </Button>
            <Button variant="outline" onClick={() => onSwitchTab('placements')}>
              Verify Placement Records
            </Button>
            <Button variant="outline" onClick={() => onSwitchTab('experiences')}>
              Moderate Reported Experiences
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (mode === 'notifications') {
    const items = notifData?.items || [];
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-indigo-500" />
            Platform Notifications ({notifData?.unreadCount ?? 0} unread)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {items.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No platform alerts yet"
              description="Pending college/company verification notices and reported experiences appear here."
            />
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs flex justify-between gap-2"
              >
                <div>
                  <p className="font-bold">{n.title}</p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">{n.message}</p>
                </div>
                <span className="text-slate-400 shrink-0">{new Date(n.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    );
  }

  if (mode === 'settings') {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-indigo-500" />
            Platform Configuration (Controlled Governance)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const splitCsv = (txt) => txt.split(',').map((s) => s.trim()).filter(Boolean);
              const nextAnnouncements = [...(settingsData?.announcements || [])];
              if (settingsForm.announcementTitle && settingsForm.announcementMessage) {
                nextAnnouncements.unshift({
                  title: settingsForm.announcementTitle,
                  message: settingsForm.announcementMessage,
                  audience: 'all',
                  active: true,
                });
              }
              saveSettingsMutation.mutate({
                supportedAcademicYears: splitCsv(settingsForm.yearsText),
                supportedDegrees: splitCsv(settingsForm.degreesText),
                departmentCategories: splitCsv(settingsForm.deptsText),
                industryCategories: splitCsv(settingsForm.industriesText),
                registrationOpen: settingsForm.registrationOpen,
                allowIncomingStudentRegistration: settingsForm.allowIncomingStudentRegistration,
                allowAlumniRegistration: settingsForm.allowAlumniRegistration,
                requirePlacementEvidence: settingsForm.requirePlacementEvidence,
                suspensionPolicyNotes: settingsForm.suspensionPolicyNotes,
                announcements: nextAnnouncements.slice(0, 10),
              });
            }}
            className="space-y-4"
          >
            <Input
              label="Supported Academic Years (comma-separated)"
              value={settingsForm.yearsText}
              onChange={(e) => setSettingsForm({ ...settingsForm, yearsText: e.target.value })}
            />
            <Input
              label="Supported Degree Categories"
              value={settingsForm.degreesText}
              onChange={(e) => setSettingsForm({ ...settingsForm, degreesText: e.target.value })}
            />
            <Input
              label="Department Categories"
              value={settingsForm.deptsText}
              onChange={(e) => setSettingsForm({ ...settingsForm, deptsText: e.target.value })}
            />
            <Input
              label="Company Industry Categories"
              value={settingsForm.industriesText}
              onChange={(e) => setSettingsForm({ ...settingsForm, industriesText: e.target.value })}
            />
            <div className="grid sm:grid-cols-2 gap-3 text-sm pt-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.registrationOpen}
                  onChange={(e) => setSettingsForm({ ...settingsForm, registrationOpen: e.target.checked })}
                />
                Platform Registration Open
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.allowIncomingStudentRegistration}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, allowIncomingStudentRegistration: e.target.checked })
                  }
                />
                Allow Incoming Student Signups
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.allowAlumniRegistration}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, allowAlumniRegistration: e.target.checked })
                  }
                />
                Allow Alumni Signups
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.requirePlacementEvidence}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, requirePlacementEvidence: e.target.checked })
                  }
                />
                Require Official Source / Evidence for Verified Placements
              </label>
            </div>
            <Input
              label="Account Suspension Policy Notes"
              value={settingsForm.suspensionPolicyNotes}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, suspensionPolicyNotes: e.target.value })
              }
            />
            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Input
                label="Post Announcement Title (optional)"
                value={settingsForm.announcementTitle}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, announcementTitle: e.target.value })
                }
              />
              <Input
                label="Announcement Message"
                value={settingsForm.announcementMessage}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, announcementMessage: e.target.value })
                }
              />
            </div>
            <Button type="submit" loading={saveSettingsMutation.isPending}>
              <Save className="h-4 w-4" /> Save Platform Configuration
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  // Global Audit Logs Viewer
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 grid sm:grid-cols-2 gap-3">
          <Input
            placeholder="Filter by action (e.g., PLACEMENT, ADMIN, COMPANY)..."
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setAuditPage(1);
            }}
          />
          <Select
            value={resourceFilter}
            onChange={(e) => {
              setResourceFilter(e.target.value);
              setAuditPage(1);
            }}
            options={[
              { value: 'all', label: 'All Resource Types' },
              { value: 'PlacementRecord', label: 'PlacementRecord' },
              { value: 'College', label: 'College' },
              { value: 'Company', label: 'Company' },
              { value: 'User', label: 'User' },
              { value: 'InterviewExperience', label: 'InterviewExperience' },
              { value: 'PlatformSettings', label: 'PlatformSettings' },
              { value: 'Report', label: 'Report' },
            ]}
          />
        </CardContent>
      </Card>

      <Table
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
            render: (row) => (
              <span className="text-xs">
                {row.actor?.name || row.actorRole || 'System'} ({row.actorRole || 'sys'})
              </span>
            ),
          },
          {
            key: 'college',
            header: 'College Scope',
            render: (row) => row.college?.name || 'Platform Global',
          },
          { key: 'resourceType', header: 'Resource' },
          {
            key: 'createdAt',
            header: 'Timestamp',
            render: (row) => new Date(row.createdAt).toLocaleString(),
          },
        ]}
      />
      {auditData?.pagination && <Pagination pagination={auditData.pagination} onPageChange={setAuditPage} />}
    </div>
  );
}
