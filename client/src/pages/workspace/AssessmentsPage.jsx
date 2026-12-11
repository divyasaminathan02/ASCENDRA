import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck, Clock, Play, ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Select,
  SkeletonCard,
  Tabs,
  useToast,
} from '@/components/ui';

export function AssessmentsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('available');
  const [category, setCategory] = useState('all');
  const [scope, setScope] = useState('all');

  const [activeAssessment, setActiveAssessment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['college-assessments', category, scope],
    queryFn: async () => {
      const { data: res } = await api.get('/assessments', { params: { category, scope } });
      return res.data.items;
    },
  });

  const { data: attempts = [] } = useQuery({
    queryKey: ['my-assessment-attempts'],
    queryFn: async () => {
      const { data: res } = await api.get('/assessments/my/attempts');
      return res.data;
    },
  });

  useEffect(() => {
    if (!activeAssessment || secondsLeft <= 0) return undefined;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [activeAssessment, secondsLeft]);

  const startAssessment = async (id) => {
    try {
      const { data: res } = await api.get(`/assessments/${id}`);
      const item = res.data;
      setActiveAssessment(item);
      setAnswers({});
      setResult(null);
      setSecondsLeft((item.durationMinutes || 30) * 60);
    } catch (err) {
      toast({ title: 'Cannot open assessment', description: getApiErrorMessage(err), type: 'error' });
    }
  };

  const submitMutation = useMutation({
    mutationFn: () =>
      api.post(`/assessments/${activeAssessment.id}/submit`, {
        answers: activeAssessment.questions.map((q) => ({
          questionId: q.id,
          answer: answers[q.id] || '',
        })),
        timeTakenSeconds: Math.max(0, (activeAssessment.durationMinutes || 30) * 60 - secondsLeft),
      }),
    onSuccess: (res) => {
      setResult(res.data.data);
      queryClient.invalidateQueries({ queryKey: ['college-assessments'] });
      queryClient.invalidateQueries({ queryKey: ['my-assessment-attempts'] });
      toast({ title: `Submitted: ${res.data.data.percentage}%`, type: 'success' });
    },
    onError: (err) => toast({ title: 'Submission failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  if (activeAssessment) {
    const mins = Math.floor(secondsLeft / 60);
    const secs = String(secondsLeft % 60).padStart(2, '0');
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="amber">{activeAssessment.scope === 'college' ? 'College Assigned' : 'Platform Practice'}</Badge>
            <h1 className="font-editorial text-2xl font-semibold mt-1">{activeAssessment.title}</h1>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="primary">
              <Clock className="h-3.5 w-3.5" /> {mins}:{secs}
            </Badge>
            <Button variant="ghost" onClick={() => setActiveAssessment(null)}>
              Exit
            </Button>
          </div>
        </div>

        {result ? (
          <Card>
            <CardHeader>
              <CardTitle>Assessment Result: {result.percentage}%</CardTitle>
              <CardDescription>
                Score {result.score} / {result.maxScore}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {result.detailedReview?.map((r, i) => (
                <div
                  key={r.questionId}
                  className="rounded-xl border border-[#D5C4A1]/20 p-4 space-y-1.5 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">
                      Q{i + 1}. {r.prompt}
                    </span>
                    <Badge variant={r.isCorrect ? 'success' : 'danger'}>
                      {r.isCorrect ? `+${r.marksEarned}` : `0/${r.maxMarks}`}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#82715D]">
                    Your answer: {r.submittedAnswer || 'Skipped'} • Correct answer: {r.correctAnswer}
                  </p>
                  {r.explanation && <p className="text-xs text-[#C8BCA8]">{r.explanation}</p>}
                </div>
              ))}
              <Button onClick={() => setActiveAssessment(null)}>Back to Assessments</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {activeAssessment.questions.map((q, idx) => (
              <Card key={q.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="neutral">{q.topic}</Badge>
                    <span className="text-xs text-[#82715D]">{q.marks} marks</span>
                  </div>
                  <p className="font-semibold text-sm">
                    {idx + 1}. {q.prompt}
                  </p>
                  {q.options?.length > 0 ? (
                    <div className="grid sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                            answers[q.id] === opt
                              ? 'border-[#D5C4A1] bg-[#D5C4A1]/20 text-[#E9E1D3] font-semibold'
                              : 'border-[#82715D]/25 hover:border-[#D5C4A1]/40'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Enter your answer..."
                      className="w-full h-10 rounded-xl border border-[#82715D]/30 bg-[#171613]/80 px-3 text-sm"
                    />
                  )}
                </CardContent>
              </Card>
            ))}

            <div className="flex justify-end">
              <Button size="lg" loading={submitMutation.isPending} onClick={() => submitMutation.mutate()}>
                <CheckCircle2 className="h-4 w-4" /> Submit Assessment
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-semibold">
          College & Practice Assessments
        </h1>
        <p className="text-sm text-[#5A4D3E] dark:text-[#A99B87]">
          Take technical, aptitude, and coding mock tests assigned strictly to your college,
          department, and graduating batch, alongside platform practice tests.
        </p>
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'available', label: 'Assigned & Practice Tests', icon: ClipboardCheck },
          { id: 'history', label: `My Attempts (${attempts.length})`, icon: ShieldCheck },
        ]}
      />

      {tab === 'available' ? (
        <>
          <div className="flex flex-wrap gap-3">
            <Select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="sm:w-56"
              options={[
                { value: 'all', label: 'All eligible scopes' },
                { value: 'college', label: 'My College Assigned' },
                { value: 'global', label: 'Platform Practice' },
              ]}
            />
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="sm:w-56"
              options={[
                { value: 'all', label: 'All categories' },
                { value: 'technical', label: 'Technical CS' },
                { value: 'aptitude', label: 'Quantitative & Aptitude' },
                { value: 'coding', label: 'Coding & Algorithms' },
                { value: 'mixed', label: 'Mixed Placement Mock' },
              ]}
            />
          </div>

          {isLoading ? (
            <SkeletonCard />
          ) : !data?.length ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No eligible assessments yet"
              description="College mock tests scheduled by your placement admin or global practice tests will appear here."
            />
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {data.map((a) => (
                <Card key={a.id} className="flex flex-col justify-between">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={a.scope === 'college' ? 'amber' : 'primary'}>
                        {a.scope === 'college' ? a.college?.code || 'College Test' : 'Global Practice'}
                      </Badge>
                      <Badge variant="neutral">{a.category}</Badge>
                    </div>
                    <h2 className="font-editorial text-lg font-semibold">{a.title}</h2>
                    <p className="text-xs text-[#5A4D3E] dark:text-[#A99B87] line-clamp-2">
                      {a.description || 'Timed placement preparation test.'}
                    </p>
                    <div className="text-xs text-[#82715D] flex items-center gap-3">
                      <span>{a.questionCount} questions</span>
                      <span>•</span>
                      <span>{a.durationMinutes} min</span>
                    </div>
                    {a.myLatestAttempt && (
                      <Badge variant="success">Last Score: {a.myLatestAttempt.percentage}%</Badge>
                    )}
                  </CardContent>
                  <div className="px-5 pb-5">
                    <Button className="w-full" size="sm" onClick={() => startAssessment(a.id)}>
                      <Play className="h-3.5 w-3.5" /> Start Assessment
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          {attempts.length === 0 ? (
            <EmptyState
              title="No assessment attempts yet"
              description="Complete an assessment above to view your score analytics here."
            />
          ) : (
            attempts.map((att) => (
              <Card key={att.id}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm">{att.assessmentTitle}</p>
                    <p className="text-xs text-[#82715D]">
                      {att.scope} • {att.category} • {new Date(att.submittedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant={att.percentage >= 70 ? 'success' : 'amber'}>
                    {att.score}/{att.maxScore} ({att.percentage}%)
                  </Badge>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
