import { useEffect, useState } from 'react';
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
import { Clock, Mic, Play, Send, StopCircle } from 'lucide-react';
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

export function InterviewsPage() {
  const { toast } = useToast();
  const { resolvedTheme } = useTheme();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('practice');
  const [page, setPage] = useState(1);
  const [config, setConfig] = useState({
    companyId: '',
    companyName: 'General Practice',
    targetRole: 'Software Engineer',
    category: 'technical',
    difficulty: 'medium',
    questionCount: '4',
    durationMinutes: '20',
  });

  const [activeSession, setActiveSession] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'in_progress') return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeSession]);

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-for-interviews'],
    queryFn: async () => {
      const { data } = await api.get('/companies', { params: { limit: 30 } });
      return data.data.items;
    },
  });

  const { data: historyData, isLoading, isError, refetch } = useQuery({
    queryKey: ['ai-interviews', page],
    queryFn: async () => {
      const { data } = await api.get('/ai/interviews', { params: { page, limit: 8 } });
      return data.data;
    },
  });

  const startMutation = useMutation({
    mutationFn: () =>
      api.post('/ai/interviews/start', {
        companyId: config.companyId || undefined,
        companyName: config.companyName,
        targetRole: config.targetRole,
        category: config.category,
        difficulty: config.difficulty,
        questionCount: Number(config.questionCount),
        durationMinutes: Number(config.durationMinutes),
      }),
    onSuccess: (res) => {
      setActiveSession(res.data.data);
      setSecondsLeft(Number(config.durationMinutes) * 60);
      setAnswerText('');
      toast({ title: 'Mock interview started', description: 'Good luck—rise ready!', type: 'success' });
    },
    onError: (err) => toast({ title: 'Could not start', description: getApiErrorMessage(err), type: 'error' }),
  });

  const submitAnswerMutation = useMutation({
    mutationFn: () =>
      api.post(`/ai/interviews/${activeSession.id}/answer`, { answer: answerText }),
    onSuccess: (res) => {
      const updated = res.data.data;
      setAnswerText('');
      if (updated.status === 'completed') {
        setActiveSession(null);
        setSelectedReport(updated);
        setTab('reports');
        queryClient.invalidateQueries({ queryKey: ['ai-interviews'] });
        queryClient.invalidateQueries({ queryKey: ['ai-analytics'] });
        toast({
          title: `Interview completed: ${updated.overallScore}/100`,
          type: 'success',
        });
      } else {
        setActiveSession(updated);
        toast({ title: 'Answer evaluated! Next question ready.', type: 'info' });
      }
    },
    onError: (err) => toast({ title: 'Submit failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const endMutation = useMutation({
    mutationFn: () => api.post(`/ai/interviews/${activeSession.id}/end`),
    onSuccess: (res) => {
      setActiveSession(null);
      setSelectedReport(res.data.data);
      setTab('reports');
      queryClient.invalidateQueries({ queryKey: ['ai-interviews'] });
      toast({ title: 'Interview report generated', type: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Failed to finalize interview',
        description: err?.response?.data?.error?.message || 'Please try again.',
        type: 'error',
      });
    },
  });

  const interviews = historyData?.items || [];
  const pagination = historyData?.pagination;
  const currentTurn = activeSession?.turns?.[activeSession.turns.length - 1];
  const lastEvaluatedTurn =
    activeSession?.turns?.length > 1
      ? activeSession.turns[activeSession.turns.length - 2]
      : null;

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const trendData = [...interviews]
    .filter((i) => i.status === 'completed')
    .reverse()
    .map((i, idx) => ({
      name: `#${idx + 1}`,
      overall: i.overallScore ?? 0,
      technical: i.technicalScore ?? 0,
      communication: i.communicationScore ?? 0,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">AI Text Mock Interview</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          RAG-grounded adaptive interviews evaluated against transparent technical & behavioral rubrics.
        </p>
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'practice', label: activeSession ? 'Active Interview Room' : 'Configure & Start', icon: Mic },
          { id: 'reports', label: `Interview Reports (${pagination?.total ?? interviews.length})` },
        ]}
      />

      {tab === 'practice' && (
        <>
          {!activeSession ? (
            <Card>
              <CardHeader>
                <CardTitle>Configure Your Mock Interview</CardTitle>
                <CardDescription>
                  Retrieves relevant college company profiles, questions, and approved experiences before starting.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    startMutation.mutate();
                  }}
                  className="space-y-4"
                >
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <Select
                      label="Company"
                      value={config.companyId}
                      onChange={(e) => {
                        const comp = companies.find((c) => c.id === e.target.value);
                        setConfig({
                          ...config,
                          companyId: e.target.value,
                          companyName: comp ? comp.name : 'General Practice',
                        });
                      }}
                      options={[
                        { value: '', label: 'General Practice' },
                        ...companies.map((c) => ({ value: c.id, label: c.name })),
                      ]}
                    />
                    <Input
                      label="Target Role"
                      required
                      value={config.targetRole}
                      onChange={(e) => setConfig({ ...config, targetRole: e.target.value })}
                    />
                    <Select
                      label="Interview Category"
                      value={config.category}
                      onChange={(e) => setConfig({ ...config, category: e.target.value })}
                      options={[
                        { value: 'technical', label: 'Technical Interview' },
                        { value: 'hr', label: 'HR Interview' },
                        { value: 'behavioral', label: 'Behavioral Interview' },
                        { value: 'project', label: 'Project-Based Interview' },
                        { value: 'problem_solving', label: 'Problem-Solving Interview' },
                      ]}
                    />
                    <Select
                      label="Difficulty"
                      value={config.difficulty}
                      onChange={(e) => setConfig({ ...config, difficulty: e.target.value })}
                      options={[
                        { value: 'easy', label: 'Easy' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'hard', label: 'Hard' },
                      ]}
                    />
                    <Select
                      label="Number of Questions"
                      value={config.questionCount}
                      onChange={(e) => setConfig({ ...config, questionCount: e.target.value })}
                      options={[
                        { value: '3', label: '3 Questions' },
                        { value: '4', label: '4 Questions' },
                        { value: '5', label: '5 Questions' },
                        { value: '6', label: '6 Questions' },
                      ]}
                    />
                    <Select
                      label="Duration"
                      value={config.durationMinutes}
                      onChange={(e) => setConfig({ ...config, durationMinutes: e.target.value })}
                      options={[
                        { value: '15', label: '15 Minutes' },
                        { value: '20', label: '20 Minutes' },
                        { value: '30', label: '30 Minutes' },
                      ]}
                    />
                  </div>
                  <Button type="submit" loading={startMutation.isPending}>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Start Mock Interview
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <Card>
                <CardContent className="p-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary" className="uppercase">
                      {activeSession.type?.replace('_', ' ')}
                    </Badge>
                    <span className="font-bold text-sm">
                      {activeSession.companyName} &bull; {activeSession.targetRole}
                    </span>
                    <Badge variant="neutral">
                      Question {activeSession.turns.length} of {activeSession.questionCount}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      {formatTimer(secondsLeft)}
                    </span>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => endMutation.mutate()}
                      loading={endMutation.isPending}
                    >
                      <StopCircle className="h-4 w-4" aria-hidden="true" />
                      End Interview
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {lastEvaluatedTurn && lastEvaluatedTurn.answer && (
                <Card className="border-indigo-200 dark:border-indigo-500/30">
                  <CardContent className="p-4 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        Previous Question Rubric Score: {lastEvaluatedTurn.score}/100
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{lastEvaluatedTurn.explanation}</p>
                    {lastEvaluatedTurn.suggestedImprovedAnswer && (
                      <p className="text-emerald-700 dark:text-emerald-400">
                        Model tip: {lastEvaluatedTurn.suggestedImprovedAnswer}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}

              {currentTurn && (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="violet">{currentTurn.sourceLabel}</Badge>
                      {currentTurn.isFollowUp && <Badge variant="amber">Follow-up</Badge>}
                    </div>
                    <CardTitle className="pt-2">{currentTurn.question}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <textarea
                      rows={5}
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                      placeholder="Write a structured response with reasoning, trade-offs, or STAR examples..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 text-sm"
                    />
                    <div className="flex justify-end">
                      <Button
                        onClick={() => submitAnswerMutation.mutate()}
                        disabled={answerText.trim().length < 2}
                        loading={submitAnswerMutation.isPending}
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        Submit Answer
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}

      {tab === 'reports' && (
        <div className="space-y-6">
          {trendData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Mock Interview Performance Trend</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                    <XAxis dataKey="name" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Line type="monotone" dataKey="overall" name="Overall" stroke="#4f46e5" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="technical" name="Technical" stroke="#7c3aed" />
                    <Line type="monotone" dataKey="communication" name="Communication" stroke="#f59e0b" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {selectedReport && (
            <Card className="border-indigo-300 dark:border-indigo-500/40">
              <CardHeader>
                <CardTitle>
                  Report: {selectedReport.companyName} — {selectedReport.targetRole}
                </CardTitle>
                <CardDescription>{selectedReport.feedbackSummary}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid sm:grid-cols-3 gap-4">
                  <Stat label="Overall Rubric Score" value={`${selectedReport.overallScore ?? 0}/100`} />
                  <Stat label="Technical Score" value={`${selectedReport.technicalScore ?? 0}/100`} />
                  <Stat label="Communication Score" value={`${selectedReport.communicationScore ?? 0}/100`} />
                </div>
                {(selectedReport.turns || []).map((t, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">Q{i + 1}: {t.question}</span>
                      <Badge variant="primary">{t.score}/100</Badge>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400">Your answer: {t.answer || 'Skipped'}</p>
                    <p>{t.explanation}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {isLoading ? (
            <SkeletonCard />
          ) : isError ? (
            <EmptyState title="Could not load interview history" actionLabel="Retry" onAction={() => refetch()} />
          ) : interviews.length === 0 ? (
            <EmptyState icon={Mic} title="No mock interviews yet" />
          ) : (
            <div className="space-y-3">
              {interviews.map((item) => (
                <Card key={item.id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm">
                          {item.companyName} — {item.targetRole}
                        </span>
                        <Badge variant="primary" className="uppercase">{item.type}</Badge>
                        {item.isSample && <Badge variant="amber">Sample data</Badge>}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {new Date(item.createdAt).toLocaleString()} &bull; Score: {item.overallScore ?? '—'}/100
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setSelectedReport(item)}>
                      View Report
                    </Button>
                  </CardContent>
                </Card>
              ))}
              <Pagination pagination={pagination} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
