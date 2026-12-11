import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ExternalLink, FileCheck2, ShieldCheck, XCircle } from 'lucide-react';
import { api, API_BASE_URL, getApiErrorMessage } from '@/api/client';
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
  Modal,
  Pagination,
  Select,
  Stat,
  Table,
  useToast,
} from '@/components/ui';

export function SuperadminPlacementsTab({ colleges = [] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');

  const [reviewRecord, setReviewRecord] = useState(null);
  const [reviewForm, setReviewForm] = useState({
    verificationStatus: 'VERIFIED',
    dataClassification: 'officially_verified',
    studentsSelected: '',
    offersIssued: '',
    studentsPlaced: '',
    verificationNotes: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['superadmin-placements', page, collegeFilter, statusFilter, classFilter, yearFilter],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/placements', {
        params: {
          page,
          limit: 15,
          collegeId: collegeFilter,
          verificationStatus: statusFilter,
          classification: classFilter,
          year: yearFilter,
        },
      });
      return res.data;
    },
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['superadmin-placement-audits'],
    queryFn: async () => {
      const { data: res } = await api.get('/superadmin/placements/audit-logs');
      return res.data || [];
    },
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/superadmin/placements/${id}/verify`, payload),
    onSuccess: () => {
      setReviewRecord(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-placements'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-placement-audits'] });
      queryClient.invalidateQueries({ queryKey: ['college-placement-intel'] });
      queryClient.invalidateQueries({ queryKey: ['company-placements'] });
      toast({ title: 'Placement verification recorded & audited', type: 'success' });
    },
    onError: (err) => toast({ title: 'Review failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const openReview = (row) => {
    setReviewRecord(row);
    setReviewForm({
      verificationStatus: row.verificationStatus || 'VERIFIED',
      dataClassification: row.dataClassification || 'officially_verified',
      studentsSelected: row.studentsSelected ?? '',
      offersIssued: row.offersIssued ?? '',
      studentsPlaced: row.studentsPlaced ?? '',
      verificationNotes: row.verificationNotes || '',
    });
  };

  const baseApi = API_BASE_URL.replace(/\/$/, '');
  const summary = data?.summary || {};
  const records = data?.items || [];

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-3 gap-4">
        <Stat label="Pending Review" value={summary.pendingCount ?? 0} />
        <Stat label="Officially Verified" value={summary.verifiedCount ?? 0} />
        <Stat label="Rejected Records" value={summary.rejectedCount ?? 0} />
      </div>

      <Card>
        <CardContent className="p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select
            aria-label="Filter by college"
            value={collegeFilter}
            onChange={(e) => {
              setCollegeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Colleges' },
              ...colleges.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` })),
            ]}
          />
          <Select
            aria-label="Filter by verification status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Verification Statuses' },
              { value: 'PENDING', label: 'Pending Review' },
              { value: 'VERIFIED', label: 'Verified' },
              { value: 'OUTDATED', label: 'Needs Correction / Outdated' },
              { value: 'REJECTED', label: 'Rejected' },
            ]}
          />
          <Select
            aria-label="Filter by classification"
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Classifications' },
              { value: 'officially_verified', label: 'Officially Verified' },
              { value: 'community_contributed', label: 'Community Contributed' },
              { value: 'source_imported', label: 'Source Imported' },
              { value: 'rejected', label: 'Rejected' },
            ]}
          />
          <Select
            aria-label="Filter by recruitment year"
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Years' },
              { value: '2026', label: '2026' },
              { value: '2025', label: '2025' },
              { value: '2024', label: '2024' },
              { value: '2023', label: '2023' },
            ]}
          />
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="p-6 text-sm text-slate-500">Loading placement records...</CardContent>
        </Card>
      ) : records.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="No placement records match your filters"
          description="Try clearing your college or verification status filters."
        />
      ) : (
        <Table
          data={records}
          columns={[
            {
              key: 'company',
              header: 'Company & College',
              render: (row) => (
                <div className="flex items-center gap-2.5">
                  {row.company && <CompanyLogo company={row.company} size="sm" />}
                  <div>
                    <p className="font-bold">{row.company?.name || 'Company'}</p>
                    <p className="text-[11px] text-slate-500">
                      {row.college?.name} &bull; {row.academicYear || row.recruitmentYear}
                    </p>
                  </div>
                </div>
              ),
            },
            {
              key: 'metrics',
              header: 'Selection Stats',
              render: (row) => (
                <span className="text-xs">
                  Sel: {row.studentsSelected ?? 'N/A'} &bull; Placed: {row.studentsPlaced ?? 'N/A'}{' '}
                  &bull; Offers: {row.offersIssued ?? 'N/A'}
                </span>
              ),
            },
            {
              key: 'source',
              header: 'Evidence',
              render: (row) => {
                const href = row.sourceDocument?.hasUploadedFile
                  ? `${baseApi}/placements/evidence/${row.sourceDocument.id}`
                  : row.sourceUrl || row.sourceDocument?.sourceUrl || '';
                return href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Inspect <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-xs text-slate-400">No link</span>
                );
              },
            },
            {
              key: 'verificationStatus',
              header: 'Classification & Status',
              render: (row) => (
                <div className="space-y-1">
                  <Badge
                    variant={
                      row.verificationStatus === 'VERIFIED'
                        ? 'success'
                        : row.verificationStatus === 'REJECTED'
                          ? 'danger'
                          : 'amber'
                    }
                  >
                    {row.verificationStatus}
                  </Badge>
                  <p className="text-[10px] text-slate-400 capitalize">
                    {(row.dataClassification || '').replace(/_/g, ' ')}
                  </p>
                </div>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              render: (row) => (
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => openReview(row)}>
                    Review / Edit
                  </Button>
                  {row.verificationStatus !== 'VERIFIED' && (
                    <Button
                      size="sm"
                      onClick={() =>
                        verifyMutation.mutate({
                          id: row.id,
                          payload: {
                            verificationStatus: 'VERIFIED',
                            dataClassification: 'officially_verified',
                            verificationNotes: 'Approved by Super Admin review',
                          },
                        })
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Approve
                    </Button>
                  )}
                  {row.verificationStatus !== 'REJECTED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        verifyMutation.mutate({
                          id: row.id,
                          payload: {
                            verificationStatus: 'REJECTED',
                            dataClassification: 'rejected',
                            verificationNotes: 'Rejected due to unsupported evidence',
                          },
                        })
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      {data?.pagination && <Pagination pagination={data.pagination} onPageChange={setPage} />}

      {auditLogs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-indigo-500" aria-hidden="true" />
              Recent Placement Verification Audit History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {auditLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2"
              >
                <div>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">{log.action}</span>{' '}
                  &bull; <span>{log.college?.name || 'Platform'}</span> &bull;{' '}
                  <span className="text-slate-500">by {log.actor?.name || log.actor?.role || 'Admin'}</span>
                </div>
                <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Modal
        open={Boolean(reviewRecord)}
        onClose={() => setReviewRecord(null)}
        title={`Verify & Edit Record — ${reviewRecord?.company?.name || ''}`}
        size="lg"
      >
        {reviewRecord && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyMutation.mutate({
                id: reviewRecord.id,
                payload: {
                  verificationStatus: reviewForm.verificationStatus,
                  dataClassification: reviewForm.dataClassification,
                  studentsSelected:
                    reviewForm.studentsSelected === '' ? null : Number(reviewForm.studentsSelected),
                  offersIssued:
                    reviewForm.offersIssued === '' ? null : Number(reviewForm.offersIssued),
                  studentsPlaced:
                    reviewForm.studentsPlaced === '' ? null : Number(reviewForm.studentsPlaced),
                  verificationNotes: reviewForm.verificationNotes,
                },
              });
            }}
            className="space-y-4"
          >
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-xs space-y-1">
              <p className="font-bold">{reviewRecord.college?.name}</p>
              <p className="text-slate-500">
                Source: {reviewRecord.sourceName || 'Not specified'}{' '}
                {reviewRecord.sourceUrl ? `(${reviewRecord.sourceUrl})` : ''}
              </p>
              {reviewRecord.revisionHistory?.length > 0 && (
                <p className="text-[11px] text-indigo-500">
                  Prior revisions logged: {reviewRecord.revisionHistory.length}
                </p>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <Select
                label="Verification Status"
                value={reviewForm.verificationStatus}
                onChange={(e) => setReviewForm({ ...reviewForm, verificationStatus: e.target.value })}
                options={[
                  { value: 'VERIFIED', label: 'Officially Verified' },
                  { value: 'PENDING', label: 'Pending / Request Correction' },
                  { value: 'OUTDATED', label: 'Outdated' },
                  { value: 'REJECTED', label: 'Rejected' },
                ]}
              />
              <Select
                label="Data Classification"
                value={reviewForm.dataClassification}
                onChange={(e) => setReviewForm({ ...reviewForm, dataClassification: e.target.value })}
                options={[
                  { value: 'officially_verified', label: 'Officially Verified' },
                  { value: 'community_contributed', label: 'Community Contributed' },
                  { value: 'source_imported', label: 'Source Imported' },
                  { value: 'rejected', label: 'Rejected' },
                ]}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Input
                label="Students Selected"
                type="number"
                value={reviewForm.studentsSelected}
                onChange={(e) => setReviewForm({ ...reviewForm, studentsSelected: e.target.value })}
              />
              <Input
                label="Students Placed"
                type="number"
                value={reviewForm.studentsPlaced}
                onChange={(e) => setReviewForm({ ...reviewForm, studentsPlaced: e.target.value })}
              />
              <Input
                label="Offers Issued"
                type="number"
                value={reviewForm.offersIssued}
                onChange={(e) => setReviewForm({ ...reviewForm, offersIssued: e.target.value })}
              />
            </div>

            <Input
              label="Verification / Correction Notes"
              value={reviewForm.verificationNotes}
              onChange={(e) => setReviewForm({ ...reviewForm, verificationNotes: e.target.value })}
            />

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReviewRecord(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={verifyMutation.isPending}>
                Save Verification Decision
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
