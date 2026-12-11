import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, FileUp, ShieldCheck } from 'lucide-react';
import { api, API_BASE_URL, getApiErrorMessage } from '@/api/client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  Select,
  useToast,
} from '@/components/ui';

export function AdminReportUploadPanel({ catalogCompanies = [] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [academicYear, setAcademicYear] = useState('2024-2025');
  const [documentType, setDocumentType] = useState('annual_placement_report');
  const [sourceUrl, setSourceUrl] = useState('');
  const [file, setFile] = useState(null);

  const [reviewDoc, setReviewDoc] = useState(null);
  const [reviewAcademicYear, setReviewAcademicYear] = useState('2024-2025');
  const [reviewYear, setReviewYear] = useState('2025');
  const [companyRows, setCompanyRows] = useState([]);
  const [departmentRows, setDepartmentRows] = useState([]);

  const { data: docs = [] } = useQuery({
    queryKey: ['admin-source-documents'],
    queryFn: async () => {
      const { data } = await api.get('/admin/source-documents');
      return data.data || [];
    },
  });

  const openReviewForDoc = (doc) => {
    const summary = doc?.extractedSummary || {};
    setReviewDoc(doc);
    setReviewAcademicYear(doc.academicYear || summary.detectedAcademicYear || '2024-2025');
    setReviewYear(String(summary.detectedRecruitmentYear || 2025));
    setCompanyRows(
      (summary.extractedCompanies || []).map((c, idx) => ({
        ...c,
        _rowId: `${idx}-${c.companyName}`,
        include: Boolean(c.matchedCompanyId),
      }))
    );
    setDepartmentRows(
      (summary.extractedDepartments || []).map((d, idx) => ({
        ...d,
        _rowId: `${idx}-${d.department}`,
        include: true,
      }))
    );
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('file', file);
      if (title.trim()) fd.append('title', title.trim());
      if (academicYear.trim()) fd.append('academicYear', academicYear.trim());
      fd.append('documentType', documentType);
      if (sourceUrl.trim()) fd.append('sourceUrl', sourceUrl.trim());
      const { data } = await api.post('/admin/placement-reports/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data;
    },
    onSuccess: (doc) => {
      setTitle('');
      setSourceUrl('');
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['admin-source-documents'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
      toast({
        title: 'Report uploaded & extracted',
        description: 'Review the extracted candidates below and confirm before publishing.',
        type: 'success',
      });
      openReviewForDoc(doc);
    },
    onError: (err) => {
      toast({ title: 'Upload failed', description: getApiErrorMessage(err), type: 'error' });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async ({ markAsVerified }) => {
      const selectedCompanies = companyRows
        .filter((r) => r.include && r.matchedCompanyId)
        .map((r) => ({
          matchedCompanyId: r.matchedCompanyId,
          recruitmentType: r.recruitmentType || 'on_campus',
          roleTitle: r.roleTitle || '',
          department: r.department || '',
          eligibleBranches: r.eligibleBranches || [],
          studentsEligible: r.studentsEligible ?? null,
          studentsAppeared: r.studentsAppeared ?? null,
          studentsSelected: r.studentsSelected ?? null,
          offersIssued: r.offersIssued ?? null,
          studentsPlaced: r.studentsPlaced ?? null,
          minCgpa: r.minCgpa ?? null,
          minPackageLpa: r.minPackageLpa ?? null,
          maxPackageLpa: r.maxPackageLpa ?? null,
          internshipStipendMonthly: r.internshipStipendMonthly ?? null,
          compensationType: r.compensationType || 'unspecified',
        }));

      const selectedDepts = departmentRows
        .filter((d) => d.include && d.department)
        .map((d) => ({
          department: d.department,
          degree: d.degree || '',
          eligibleStudents: d.eligibleStudents ?? null,
          studentsPlaced: d.studentsPlaced ?? null,
          totalOffers: d.totalOffers ?? null,
          placementPercentage: d.placementPercentage ?? null,
          highestPackageLpa: d.highestPackageLpa ?? null,
          averagePackageLpa: d.averagePackageLpa ?? null,
          medianPackageLpa: d.medianPackageLpa ?? null,
          recruitingCompaniesCount: d.recruitingCompaniesCount ?? null,
        }));

      const { data } = await api.post(`/admin/placement-reports/${reviewDoc.id}/publish`, {
        academicYear: reviewAcademicYear,
        recruitmentYear: Number(reviewYear),
        markAsVerified,
        companyRows: selectedCompanies,
        departmentRows: selectedDepts,
      });
      return data.data;
    },
    onSuccess: (res) => {
      setReviewDoc(null);
      queryClient.invalidateQueries({ queryKey: ['admin-source-documents'] });
      queryClient.invalidateQueries({ queryKey: ['admin-placement-records'] });
      queryClient.invalidateQueries({ queryKey: ['college-placement-intel'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
      toast({
        title: `Published ${res.publishedRecordsCount} company records (${res.verificationStatus})`,
        type: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Publish failed', description: getApiErrorMessage(err), type: 'error' });
    },
  });

  const baseApi = API_BASE_URL.replace(/\/$/, '');

  return (
    <Card className="lg:col-span-5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-indigo-500" aria-hidden="true" />
          Official Placement Report Upload & Extraction Review (PDF, XLSX, CSV)
        </CardTitle>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Original files are stored securely as supporting evidence. Extracted rows always remain pending until you explicitly confirm and publish them.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) {
              toast({ title: 'Please choose a PDF, XLSX, or CSV file', type: 'warning' });
              return;
            }
            uploadMutation.mutate();
          }}
          className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <Input
            label="Report Title"
            placeholder="Annual Placement Report 2024-25"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Select
            label="Document Type"
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
            options={[
              { value: 'annual_placement_report', label: 'Annual Placement Report' },
              { value: 'company_wise_report', label: 'Company-Wise Report' },
              { value: 'department_report', label: 'Department-Wise Statistics' },
              { value: 'placement_brochure', label: 'Placement Brochure' },
              { value: 'official_notice', label: 'Official Notice' },
              { value: 'nirf_report', label: 'NIRF Placement Report' },
            ]}
          />
          <Input
            label="Academic Year"
            placeholder="2024-2025"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
          />
          <Input
            label="Official URL (optional)"
            placeholder="https://college.edu/placements.pdf"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
          />
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Report File (.pdf / .xlsx / .csv)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="file"
                accept=".pdf,.xlsx,.csv,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="text-xs w-full file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold hover:file:bg-indigo-100"
              />
              <Button type="submit" size="sm" loading={uploadMutation.isPending}>
                <FileUp className="h-4 w-4" aria-hidden="true" />
                Upload
              </Button>
            </div>
          </div>
        </form>

        {docs.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Uploaded Official Evidence & Reports ({docs.length})
            </p>
            <div className="grid md:grid-cols-2 gap-2.5">
              {docs.slice(0, 6).map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold truncate">{doc.title}</span>
                      <Badge variant={doc.verificationStatus === 'VERIFIED' ? 'success' : 'amber'}>
                        {doc.verificationStatus}
                      </Badge>
                      {doc.extractionStatus && doc.extractionStatus !== 'none' && (
                        <Badge variant="primary">{doc.extractionStatus}</Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {doc.academicYear || 'No year'} &bull; {doc.originalFileName || doc.documentType}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {doc.extractedSummary && (
                      <Button size="sm" variant="outline" onClick={() => openReviewForDoc(doc)}>
                        Review Extracted
                      </Button>
                    )}
                    {doc.fileStoragePath && (
                      <a
                        href={`${baseApi}/placements/evidence/${doc.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button size="sm" variant="ghost">
                          File
                        </Button>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>

      <Modal
        open={Boolean(reviewDoc)}
        onClose={() => setReviewDoc(null)}
        title={`Review Extracted Data — ${reviewDoc?.title || ''}`}
        size="xl"
      >
        {reviewDoc && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Academic Year"
                value={reviewAcademicYear}
                onChange={(e) => setReviewAcademicYear(e.target.value)}
              />
              <Input
                label="Recruitment Year"
                type="number"
                value={reviewYear}
                onChange={(e) => setReviewYear(e.target.value)}
              />
            </div>

            {reviewDoc.extractedSummary?.extractionWarnings?.length > 0 && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-800 dark:text-amber-200">
                {reviewDoc.extractedSummary.extractionWarnings.join(' ')}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold">
                Extracted Company Recruitment Rows ({companyRows.length})
              </p>
              {companyRows.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No structured company rows extracted. You can still inspect the uploaded text preview or add records manually.
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {companyRows.map((row, idx) => (
                    <div
                      key={row._rowId}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 grid sm:grid-cols-12 gap-2 items-center text-xs"
                    >
                      <div className="sm:col-span-4 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={row.include}
                          onChange={(e) =>
                            setCompanyRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, include: e.target.checked } : r))
                            )
                          }
                        />
                        <div className="min-w-0">
                          <p className="font-bold truncate">{row.companyName}</p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {row.matchedCompanyName
                              ? `Matched: ${row.matchedCompanyName}`
                              : 'Select catalog match ->'}
                          </p>
                        </div>
                      </div>
                      <div className="sm:col-span-3">
                        <Select
                          value={row.matchedCompanyId || ''}
                          onChange={(e) =>
                            setCompanyRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      matchedCompanyId: e.target.value,
                                      include: Boolean(e.target.value),
                                    }
                                  : r
                              )
                            )
                          }
                          options={[
                            { value: '', label: 'Unmatched (skip)' },
                            ...catalogCompanies.map((c) => ({ value: c.id, label: c.name })),
                          ]}
                        />
                      </div>
                      <div className="sm:col-span-3 text-[11px]">
                        <span>{row.roleTitle || 'Role N/A'}</span> &bull;{' '}
                        <span>
                          {row.maxPackageLpa != null
                            ? `₹${row.maxPackageLpa} LPA`
                            : row.internshipStipendMonthly != null
                              ? `₹${row.internshipStipendMonthly}/mo`
                              : 'Pkg N/A'}
                        </span>
                      </div>
                      <div className="sm:col-span-2 text-[11px]">
                        Sel: {row.studentsSelected ?? 'N/A'} / Placed: {row.studentsPlaced ?? 'N/A'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {departmentRows.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold">
                  Extracted Department-Wise Statistics ({departmentRows.length})
                </p>
                <div className="max-h-40 overflow-y-auto space-y-1.5 text-xs">
                  {departmentRows.map((d, idx) => (
                    <div
                      key={d._rowId}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <label className="flex items-center gap-2 font-semibold">
                        <input
                          type="checkbox"
                          checked={d.include}
                          onChange={(e) =>
                            setDepartmentRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, include: e.target.checked } : item
                              )
                            )
                          }
                        />
                        {d.department}
                      </label>
                      <span className="text-slate-500">
                        Eligible: {d.eligibleStudents ?? 'N/A'} &bull; Placed:{' '}
                        {d.studentsPlaced ?? 'N/A'} &bull; Avg: {d.averagePackageLpa ?? 'N/A'} LPA
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button variant="outline" onClick={() => setReviewDoc(null)}>
                Cancel
              </Button>
              <Button
                variant="outline"
                loading={publishMutation.isPending}
                onClick={() => publishMutation.mutate({ markAsVerified: false })}
              >
                Save as Pending Review
              </Button>
              <Button
                loading={publishMutation.isPending}
                onClick={() => publishMutation.mutate({ markAsVerified: true })}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Confirm & Publish Verified Records
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}
