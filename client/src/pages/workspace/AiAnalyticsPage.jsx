import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Brain, Search, Sparkles } from 'lucide-react';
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
  SkeletonCard,
  useToast,
} from '@/components/ui';

export function AiAnalyticsPage() {
  const { resolvedTheme } = useTheme();
  const { toast } = useToast();
  const [ragQuery, setRagQuery] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [ragResult, setRagResult] = useState(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['ai-analytics'],
    queryFn: async () => {
      const { data: res } = await api.get('/ai/analytics/overview');
      return res.data;
    },
  });

  const ragMutation = useMutation({
    mutationFn: () =>
      api.post('/ai/rag/query', {
        query: ragQuery,
        companyName,
      }),
    onSuccess: (res) => setRagResult(res.data.data),
    onError: (err) => toast({ title: 'Query failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  if (isLoading) return <SkeletonCard />;
  if (isError) {
    return (
      <EmptyState title="Could not load AI analytics" actionLabel="Retry" onAction={() => refetch()} />
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">AI Performance Dashboard & RAG Assistant</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Dedicated trend views across your resume, assessments, mock interviews, English practice, and weak DSA topics.
        </p>
      </div>

      {/* RAG Assistant */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            Ask ASCENDRA RAG (Source-Attributed Knowledge Assistant)
          </CardTitle>
          <CardDescription>
            Retrieves approved college companies, reported questions, and verified experiences with strict source labels.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!ragQuery.trim()) return;
              ragMutation.mutate();
            }}
            className="grid sm:grid-cols-4 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <Input
                label="Ask about a company, round, or topic"
                placeholder="e.g., What rounds and topics does Nimbus Cloud Labs test?"
                leftIcon={Search}
                value={ragQuery}
                onChange={(e) => setRagQuery(e.target.value)}
              />
            </div>
            <Input
              label="Filter company (optional)"
              placeholder="e.g., Nimbus"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
            <Button type="submit" loading={ragMutation.isPending}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Retrieve & Answer
            </Button>
          </form>

          {ragResult && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">Retrieval: {ragResult.retrievalMode}</Badge>
                <Badge variant={ragResult.aiMode === 'gemini' ? 'success' : 'neutral'}>
                  Generation: {ragResult.aiMode}
                </Badge>
              </div>
              <p className="leading-relaxed text-slate-700 dark:text-slate-200">{ragResult.answer}</p>

              {ragResult.previouslyReportedQuestions?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Previously Reported Questions
                  </p>
                  {ragResult.previouslyReportedQuestions.map((q, i) => (
                    <div key={i} className="text-xs flex items-center gap-2">
                      <Badge variant="success">Reported</Badge>
                      <span>{q.title}</span>
                    </div>
                  ))}
                </div>
              )}

              {ragResult.aiPracticeQuestions?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase text-violet-700 dark:text-violet-400">
                    AI-Generated Practice Questions (Not Previously Reported)
                  </p>
                  {ragResult.aiPracticeQuestions.map((q, i) => (
                    <div key={i} className="text-xs flex items-center gap-2">
                      <Badge variant="violet">AI Practice</Badge>
                      <span>{q.question}</span>
                    </div>
                  ))}
                </div>
              )}

              {ragResult.sources?.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-bold text-slate-500">Retrieved Sources ({ragResult.sources.length})</p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {ragResult.sources.map((s) => (
                      <div key={s.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5 text-xs">
                        <div className="flex items-center gap-1.5 font-bold">
                          <Badge variant="neutral">{s.sourceType}</Badge>
                          <span className="truncate">{s.sourceTitle}</span>
                        </div>
                        <p className="text-slate-500 mt-1 line-clamp-2">{s.snippet}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recommended Next Actions */}
      {(data?.recommendedNextActions || []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Personalized Next Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
              {data.recommendedNextActions.map((act, idx) => (
                <li key={idx}>{act}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Separate Trend Charts (never merged) */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resume Score History</CardTitle>
            <CardDescription>ATS-style & role match scores across versions</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.resumeTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="label" />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Line type="monotone" dataKey="overallScore" name="Match Score" stroke="#4f46e5" strokeWidth={2.5} />
                <Line type="monotone" dataKey="atsScore" name="ATS Score" stroke="#f59e0b" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Mock Interview Score History</CardTitle>
            <CardDescription>Technical vs communication rubric performance</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.interviewTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Line type="monotone" dataKey="overallScore" name="Overall" stroke="#4f46e5" strokeWidth={2.5} />
                <Line type="monotone" dataKey="technicalScore" name="Technical" stroke="#7c3aed" />
                <Line type="monotone" dataKey="communicationScore" name="Communication" stroke="#10b981" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Skill Assessment Performance</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.assessmentTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="accuracyPercent" name="Accuracy %" fill="#7c3aed" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">DSA Topic Completion & Weak Areas</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.weakTopicsDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="topic" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="completionPercent" name="Mastery %" fill="#4f46e5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
