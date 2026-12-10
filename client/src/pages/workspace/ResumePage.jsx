import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  GitCompare,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useTheme } from '@/context/ThemeContext';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Pagination,
  Select,
  SkeletonCard,
  Stat,
  Tabs,
  useToast,
} from '@/components/ui';
import CountUp from '@/components/reactbits/CountUp';

export function ResumePage() {
  const { toast } = useToast();
  const { resolvedTheme } = useTheme();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('analyzer');
  const [page, setPage] = useState(1);
  const [targetRole, setTargetRole] = useState('Software Engineer');
  const [jobDescription, setJobDescription] = useState('');
  const [file, setFile] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [compareLeft, setCompareLeft] = useState('');
  const [compareRight, setCompareRight] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['ai-resumes', page],
    queryFn: async () => {
      const { data: res } = await api.get('/ai/resumes', { params: { page, limit: 8 } });
      return res.data;
    },
  });

  const { data: compareData, isFetching: comparing } = useQuery({
    queryKey: ['ai-resume-compare', compareLeft, compareRight],
    queryFn: async () => {
      const { data: res } = await api.get('/ai/resumes/compare', {
        params: { leftId: compareLeft, rightId: compareRight },
      });
      return res.data;
    },
    enabled: Boolean(compareLeft && compareRight && compareLeft !== compareRight),
  });

  const handleSelectFile = (selected) => {
    if (!selected) {
      setFile(null);
      return;
    }
    const isPdf = selected.type === 'application/pdf' || selected.name?.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      toast({ title: 'Unsupported file type', description: 'Please upload a PDF resume (.pdf).', type: 'error' });
      setFile(null);
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      toast({ title: 'File too large', description: 'Maximum allowed resume size is 5 MB.', type: 'error' });
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      formData.append('resume', file);
      formData.append('targetRole', targetRole);
      if (jobDescription.trim()) {
        formData.append('jobDescription', jobDescription);
      }
      const { data: res } = await api.post('/ai/resumes/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
    onSuccess: (report) => {
      queryClient.invalidateQueries({ queryKey: ['ai-resumes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['ai-analytics'] });
      setFile(null);
      setSelectedReport(report);
      toast({
        title: 'Resume analyzed!',
        description: `Match score: ${report.overallScore}/100 (${report.aiMode} mode).`,
        type: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Analysis failed', description: getApiErrorMessage(err), type: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/ai/resumes/${id}`),
    onSuccess: (_res, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['ai-resumes'] });
      if (selectedReport?.id === deletedId) setSelectedReport(null);
      toast({ title: 'Report deleted', type: 'info' });
    },
    onError: (err) => toast({ title: 'Delete failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const handleDownload = async (id) => {
    try {
      const res = await api.get(`/ai/resumes/${id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `ascendra-resume-report-${id}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: 'Download failed', description: getApiErrorMessage(err), type: 'error' });
    }
  };

  const reports = data?.items || [];
  const pagination = data?.pagination;
  const activeReport = selectedReport || reports[0] || null;
  const historyTrend = [...reports]
    .reverse()
    .map((r, i) => ({ name: `v${i + 1}`, ats: r.atsScore, match: r.overallScore }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">AI Resume Intelligence</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Skill taxonomy extraction, transparent ATS-style rubric scoring, bullet rewrites, and version history.
          </p>
        </div>
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'analyzer', label: 'AI Resume Analyzer', icon: Sparkles },
          { id: 'history', label: `History & Compare (${pagination?.total ?? reports.length})`, icon: GitCompare },
        ]}
      />

      {tab === 'analyzer' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Upload & Analyze PDF Resume</CardTitle>
              <CardDescription>
                We never fabricate qualifications—every skill and bullet rewrite traces strictly to your PDF.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!file) return;
                  analyzeMutation.mutate();
                }}
                className="space-y-4"
              >
                <div className="grid sm:grid-cols-2 gap-4">
                  <Input
                    label="Target job role"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    required
                  />
                  <div className="space-y-1.5">
                    <label htmlFor="resume-pdf" className="block text-sm font-medium">
                      Resume PDF (max 5 MB)
                    </label>
                    <input
                      id="resume-pdf"
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={(e) => handleSelectFile(e.target.files?.[0] || null)}
                      className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-xl file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="resume-jd" className="block text-sm font-medium">
                    Optional Job Description (tailors keyword & project relevance check)
                  </label>
                  <textarea
                    id="resume-jd"
                    rows={3}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste role responsibilities or required tech stack..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
                  />
                </div>
                <Button type="submit" disabled={!file} loading={analyzeMutation.isPending}>
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Run AI Resume Analysis
                </Button>
              </form>
            </CardContent>
          </Card>

          {isLoading ? (
            <SkeletonCard />
          ) : isError ? (
            <EmptyState title="Could not load resume reports" actionLabel="Retry" onAction={() => refetch()} />
          ) : !activeReport ? (
            <EmptyState
              icon={FileText}
              title="Upload your first PDF resume"
              description="Your structured ATS-style score, detected skills, and bullet improvements will appear here."
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold">{activeReport.fileName}</h2>
                  <Badge variant="primary">{activeReport.targetRole}</Badge>
                  <Badge variant={activeReport.aiMode === 'gemini' ? 'success' : 'neutral'}>
                    Mode: {activeReport.aiMode}
                  </Badge>
                  {activeReport.isSample && <Badge variant="amber">Sample data</Badge>}
                </div>
                <Button size="sm" variant="outline" onClick={() => handleDownload(activeReport.id)}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download Report
                </Button>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Stat
                  label="Resume Match"
                  value={<CountUp to={activeReport.overallScore} suffix="/100" />}
                  helper="Role & keyword fit"
                />
                <Stat
                  label="ATS-Style Score"
                  value={<CountUp to={activeReport.atsScore} suffix="/100" />}
                  helper="Rubric estimate (not commercial ATS)"
                />
                <Stat
                  label="Keyword Match"
                  value={`${activeReport.atsFormulaBreakdown?.keywordMatch ?? activeReport.sectionsScore?.skills ?? 0}%`}
                  helper="Weight: 35%"
                />
                <Stat
                  label="Impact Metrics"
                  value={`${activeReport.atsFormulaBreakdown?.impactMetrics ?? activeReport.sectionsScore?.impact ?? 0}%`}
                  helper="Weight: 25%"
                />
              </div>

              {activeReport.overviewSummary && (
                <Card>
                  <CardContent className="p-5 space-y-2">
                    <p className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                      Overview
                    </p>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {activeReport.overviewSummary}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      ATS-style formula: 35% Keyword Match + 25% Impact Metrics + 20% Section Completeness + 20% Readability.
                    </p>
                  </CardContent>
                </Card>
              )}

              <div className="grid lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Detected & Missing Skills</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-2">
                        Detected Skills ({(activeReport.detectedSkills || []).length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(activeReport.detectedSkills || []).map((s) => (
                          <Badge key={s.canonical} variant="success">
                            {s.canonical} ({Math.round((s.confidence || 1) * 100)}%)
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-amber-700 dark:text-amber-400 mb-2">
                        Missing Keywords for {activeReport.targetRole}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(activeReport.missingKeywords || []).length === 0 ? (
                          <span className="text-xs text-slate-500">No major gaps detected.</span>
                        ) : (
                          activeReport.missingKeywords.map((kw) => (
                            <Badge key={kw} variant="amber">
                              {kw}
                            </Badge>
                          ))
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Formatting & Readability Checks</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {(activeReport.formattingChecks || []).map((chk, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs">
                        {chk.passed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-bold">{chk.check}</p>
                          <p className="text-slate-500">{chk.note}</p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>

              {(activeReport.bulletImprovements || []).length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Bullet Point Rewrites (Fact-Grounded)</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {activeReport.bulletImprovements.map((b, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5 text-xs"
                      >
                        <p className="text-slate-500 line-through">{b.original}</p>
                        <p className="font-bold text-emerald-700 dark:text-emerald-400">
                          {b.improved}
                        </p>
                        <p className="text-slate-500">
                          Verb: <span className="font-semibold">{b.actionVerb}</span> &bull; {b.reason}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base text-emerald-700 dark:text-emerald-400">
                      Technical Strengths
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {(activeReport.strengths || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base text-amber-700 dark:text-amber-400">
                      Actionable Recommendations
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="list-disc pl-4 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {(activeReport.improvements || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-6">
          {historyTrend.length > 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Resume Score Improvement Trend</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                    <XAxis dataKey="name" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Line type="monotone" dataKey="match" name="Match Score" stroke="#4f46e5" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="ats" name="ATS Score" stroke="#f59e0b" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {reports.length >= 2 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Compare Two Resume Versions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <Select
                    label="Version A"
                    placeholder="Select resume"
                    value={compareLeft}
                    onChange={(e) => setCompareLeft(e.target.value)}
                    options={reports.map((r) => ({
                      value: r.id,
                      label: `${r.fileName} (${r.overallScore}/100)`,
                    }))}
                  />
                  <Select
                    label="Version B"
                    placeholder="Select resume"
                    value={compareRight}
                    onChange={(e) => setCompareRight(e.target.value)}
                    options={reports.map((r) => ({
                      value: r.id,
                      label: `${r.fileName} (${r.overallScore}/100)`,
                    }))}
                  />
                </div>
                {comparing && <p className="text-xs text-slate-500">Comparing versions...</p>}
                {compareData && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-xs space-y-2">
                    <p className="font-bold">
                      {compareData.older.fileName} → {compareData.newer.fileName}
                    </p>
                    <p>
                      Overall delta:{' '}
                      <span className="font-bold text-indigo-600">
                        {compareData.deltas.overallScoreDelta >= 0 ? '+' : ''}
                        {compareData.deltas.overallScoreDelta}
                      </span>{' '}
                      | ATS delta:{' '}
                      <span className="font-bold text-amber-600">
                        {compareData.deltas.atsScoreDelta >= 0 ? '+' : ''}
                        {compareData.deltas.atsScoreDelta}
                      </span>
                    </p>
                    {compareData.addedSkills.length > 0 && (
                      <p>Added skills: {compareData.addedSkills.join(', ')}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            {reports.map((r) => (
              <Card key={r.id}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{r.fileName}</span>
                      <Badge variant="primary">{r.targetRole}</Badge>
                      {r.isSample && <Badge variant="amber">Sample data</Badge>}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Match: {r.overallScore}/100 &bull; ATS: {r.atsScore}/100 &bull;{' '}
                      {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedReport(r);
                        setTab('analyzer');
                      }}
                    >
                      View
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleDownload(r.id)}>
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => deleteMutation.mutate(r.id)}
                      aria-label={`Delete ${r.fileName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
