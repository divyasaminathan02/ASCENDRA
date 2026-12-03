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
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Gauge,
  Sparkles,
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

export function ReadinessPage() {
  const { toast } = useToast();
  const { resolvedTheme } = useTheme();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('readiness');
  const [companyId, setCompanyId] = useState('');
  const [targetRole, setTargetRole] = useState('Software Engineer');
  const [assessmentPage, setAssessmentPage] = useState(1);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [startedAt, setStartedAt] = useState(null);
  const [lastSubmission, setLastSubmission] = useState(null);

  const { data: companiesData } = useQuery({
    queryKey: ['companies-for-readiness'],
    queryFn: async () => {
      const { data } = await api.get('/companies', { params: { limit: 30 } });
      return data.data.items;
    },
  });

  const { data: readiness, isLoading, isError, refetch } = useQuery({
    queryKey: ['ai-readiness', companyId, targetRole],
    queryFn: async () => {
      const { data } = await api.get('/ai/readiness/evaluate', {
        params: {
          companyId: companyId || undefined,
          targetRole: targetRole || undefined,
        },
      });
      return data.data;
    },
  });

  const { data: assessmentsData } = useQuery({
    queryKey: ['ai-assessments', assessmentPage],
    queryFn: async () => {
      const { data } = await api.get('/ai/readiness/assessments', {
        params: { page: assessmentPage, limit: 6 },
      });
      return data.data;
    },
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      api.post('/ai/readiness/assessments/generate', {
        companyId: companyId || undefined,
        targetRole,
        skills: readiness?.weakestSkills?.slice(0, 4).map((w) => w.skill) || [],
        count: 5,
      }),
    onSuccess: (res) => {
      setActiveAssessment(res.data.data);
      setAnswers({});
      setStartedAt(Date.now());
      setLastSubmission(null);
      setTab('assessment');
      toast({ title: 'Skill assessment ready', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const submitMutation = useMutation({
    mutationFn: () => {
      const payloadAnswers = (activeAssessment?.questions || []).map((q) => ({
        questionId: q._id,
        answer: answers[q._id] || '',
      }));
      const elapsed = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 60;
      return api.post(`/ai/readiness/assessments/${activeAssessment.id}/submit`, {
        answers: payloadAnswers,
        timeTakenSeconds: elapsed,
      });
    },
    onSuccess: (res) => {
      setLastSubmission(res.data.data.assessment);
      setActiveAssessment(null);
      queryClient.invalidateQueries({ queryKey: ['ai-readiness'] });
      queryClient.invalidateQueries({ queryKey: ['ai-assessments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['ai-analytics'] });
      toast({
        title: `Assessment scored: ${res.data.data.assessment.accuracyPercent}%`,
        description: 'Your demonstrated skills & readiness score updated.',
        type: 'success',
      });
    },
    onError: (err) => toast({ title: 'Submit failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const syncRoadmapMutation = useMutation({
    mutationFn: () =>
      api.post('/ai/readiness/roadmap/sync-tasks', {
        companyId: companyId || undefined,
        targetRole,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['planner-plans'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({
        title: `Synced ${res.data.data.syncedCount} task(s) to Study Planner`,
        type: 'success',
      });
    },
    onError: (err) => toast({ title: 'Sync failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const companies = companiesData || [];
  const chartData = (readiness?.skillComparison || []).map((item) => ({
    skill: item.skill,
    claimed: item.claimed ? 100 : 0,
    demonstrated: item.demonstratedScore ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Placement Readiness Engine</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Separates resume-claimed skills from assessment-proven skills using a transparent scoring formula.
          </p>
        </div>
        <Button onClick={() => generateMutation.mutate()} loading={generateMutation.isPending}>
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          Take Skill Assessment
        </Button>
      </div>

      {/* Company & Role Selector */}
      <Card>
        <CardContent className="p-4 grid sm:grid-cols-2 gap-4">
          <Select
            label="Target Company (optional)"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            options={[
              { value: '', label: 'General Role Benchmark' },
              ...companies.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <Input
            label="Target Role"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
          />
        </CardContent>
      </Card>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'readiness', label: 'Readiness & Roadmap', icon: Gauge },
          { id: 'assessment', label: 'Skill Assessment Engine', icon: Sparkles },
        ]}
      />

      {tab === 'readiness' && (
        <>
          {isLoading ? (
            <SkeletonCard />
          ) : isError ? (
            <EmptyState title="Could not evaluate readiness" actionLabel="Retry" onAction={() => refetch()} />
          ) : (
            <div className="space-y-6">
              {readiness?.isLowConfidence && (
                <Card className="border-amber-300 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10">
                  <CardContent className="p-4 flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" aria-hidden="true" />
                    <div className="text-xs">
                      <p className="font-bold text-amber-900 dark:text-amber-300">Low Confidence Indicator</p>
                      <p className="text-slate-700 dark:text-slate-300">{readiness.confidenceNote}</p>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Stat
                  label="Readiness Score"
                  value={<CountUp to={readiness?.overallScore ?? 0} suffix="/100" />}
                  badge={readiness?.isLowConfidence ? 'Low Confidence' : 'Reliable'}
                  badgeVariant={readiness?.isLowConfidence ? 'amber' : 'success'}
                />
                <Stat
                  label="Skill Coverage (35%)"
                  value={`${readiness?.formula?.components?.requiredSkillCoverage ?? 0}%`}
                  helper="Required skills covered"
                />
                <Stat
                  label="Demonstrated Perf (45%)"
                  value={`${readiness?.formula?.components?.demonstratedSkillPerformance ?? 0}%`}
                  helper="Actual assessment avg"
                />
                <Stat
                  label="Validation Consistency (20%)"
                  value={`${readiness?.formula?.components?.assessmentConsistency ?? 0}%`}
                  helper={`${readiness?.stats?.completedAssessmentsCount ?? 0} assessment(s)`}
                />
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Claimed vs Demonstrated Skills</CardTitle>
                  <CardDescription>
                    Skills mentioned on your resume/profile remain unverified until proven via assessment.
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                      <XAxis dataKey="skill" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Bar dataKey="claimed" name="Claimed (Profile/Resume)" fill="#a5b4fc" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="demonstrated" name="Demonstrated (Assessed %)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">Personalized Preparation Roadmap</CardTitle>
                      <CardDescription>Prioritized study steps from your weak or unverified skills</CardDescription>
                    </div>
                    {(readiness?.roadmap || []).length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => syncRoadmapMutation.mutate()}
                        loading={syncRoadmapMutation.isPending}
                      >
                        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                        Sync Tasks to Study Planner
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(readiness?.roadmap || []).length === 0 ? (
                    <p className="text-sm text-emerald-700 dark:text-emerald-400 font-semibold">
                      All required skills are currently proven!
                    </p>
                  ) : (
                    readiness.roadmap.map((item) => (
                      <div
                        key={item.skill}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="space-y-1 max-w-2xl">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm">{item.skill}</span>
                            <Badge variant={item.priority === 'high' ? 'danger' : 'amber'}>
                              {item.priority} priority
                            </Badge>
                            <Badge variant="neutral">{item.estimatedMinutes} mins</Badge>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400">{item.reason}</p>
                          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                            {item.recommendedAction}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}

      {tab === 'assessment' && (
        <div className="space-y-6">
          {activeAssessment && (
            <Card>
              <CardHeader>
                <CardTitle>
                  Active Assessment: {activeAssessment.targetRole}{' '}
                  {activeAssessment.companyName ? `(${activeAssessment.companyName})` : ''}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {activeAssessment.questions.map((q, idx) => (
                  <div
                    key={q._id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="primary">Q{idx + 1}</Badge>
                      <Badge variant="neutral">{q.skill}</Badge>
                      <Badge variant="neutral">{q.type}</Badge>
                      <Badge variant={q.isAiGenerated ? 'violet' : 'success'}>
                        {q.isAiGenerated ? 'AI Variation' : 'Curated Bank'}
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold">{q.prompt}</p>

                    {q.type === 'mcq' && q.options?.length > 0 ? (
                      <div className="grid sm:grid-cols-2 gap-2">
                        {q.options.map((opt) => (
                          <label
                            key={opt}
                            className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs cursor-pointer ${
                              answers[q._id] === opt
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 font-semibold'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`q-${q._id}`}
                              value={opt}
                              checked={answers[q._id] === opt}
                              onChange={() => setAnswers({ ...answers, [q._id]: opt })}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <textarea
                        rows={3}
                        value={answers[q._id] || ''}
                        onChange={(e) => setAnswers({ ...answers, [q._id]: e.target.value })}
                        placeholder="Write your explanation or logic..."
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
                      />
                    )}
                  </div>
                ))}

                <Button onClick={() => submitMutation.mutate()} loading={submitMutation.isPending}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Submit Assessment
                </Button>
              </CardContent>
            </Card>
          )}

          {lastSubmission && (
            <Card className="border-emerald-300 dark:border-emerald-600/40">
              <CardHeader>
                <CardTitle className="text-base">
                  Latest Assessment Result: {lastSubmission.accuracyPercent}% ({lastSubmission.score}/
                  {lastSubmission.maxScore})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {lastSubmission.questions.map((q, i) => (
                  <div key={q._id || i} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1">
                    <p className="font-bold">
                      Q{i + 1} ({q.skill}): {q.scoreEarned}/{q.maxPoints} pts
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">{q.feedback}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Assessment History</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(assessmentsData?.items || []).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{a.topic}</span>
                      {a.isSample && <Badge variant="amber">Sample data</Badge>}
                    </div>
                    <p className="text-slate-500">
                      {new Date(a.createdAt).toLocaleDateString()} &bull; Mode: {a.aiMode || 'sample'}
                    </p>
                  </div>
                  <Badge variant="primary">
                    {a.accuracyPercent || Math.round((a.score / (a.maxScore || 100)) * 100)}%
                  </Badge>
                </div>
              ))}
              <Pagination pagination={assessmentsData?.pagination} onPageChange={setAssessmentPage} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
