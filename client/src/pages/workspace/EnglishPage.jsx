import { useRef, useState } from 'react';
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
import { BookOpenCheck, Info, Mic, MicOff, Send } from 'lucide-react';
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
  Pagination,
  SkeletonCard,
  Stat,
  Tabs,
  useToast,
} from '@/components/ui';

export function EnglishPage() {
  const { toast } = useToast();
  const { resolvedTheme } = useTheme();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('test');
  const [page, setPage] = useState(1);
  const [grammarAnswers, setGrammarAnswers] = useState({});
  const [vocabularyAnswers, setVocabularyAnswers] = useState({});
  const [readingAnswers, setReadingAnswers] = useState({});
  const [writingResponse, setWritingResponse] = useState('');
  const [speakingTranscript, setSpeakingTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [inputMode, setInputMode] = useState('typed');
  const [speakingDurationSeconds, setSpeakingDurationSeconds] = useState(45);
  const [latestResult, setLatestResult] = useState(null);

  const recognitionRef = useRef(null);
  const recordStartRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const { data: template, isLoading: loadingTemplate } = useQuery({
    queryKey: ['english-template'],
    queryFn: async () => {
      const { data } = await api.get('/ai/english/test-template');
      return data.data;
    },
  });

  const { data: historyData, isLoading: loadingHistory } = useQuery({
    queryKey: ['english-history', page],
    queryFn: async () => {
      const { data } = await api.get('/ai/english/history', { params: { page, limit: 8 } });
      return data.data;
    },
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      api.post('/ai/english/submit', {
        grammarAnswers,
        vocabularyAnswers,
        readingAnswers,
        writingResponse,
        speakingTranscript,
        speakingDurationSeconds,
        pauseCount: 2,
        inputMode,
      }),
    onSuccess: (res) => {
      setLatestResult(res.data.data);
      setTab('reports');
      queryClient.invalidateQueries({ queryKey: ['english-history'] });
      queryClient.invalidateQueries({ queryKey: ['ai-analytics'] });
      toast({
        title: `Practice score: ${res.data.data.overallScore}/100`,
        type: 'success',
      });
    },
    onError: (err) => toast({ title: 'Submit failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const toggleRecording = () => {
    if (!speechSupported) return;
    if (isRecording) {
      recognitionRef.current?.stop();
      const elapsed = recordStartRef.current
        ? Math.max(5, Math.round((Date.now() - recordStartRef.current) / 1000))
        : 45;
      setSpeakingDurationSeconds(elapsed);
      setIsRecording(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += `${event.results[i][0].transcript} `;
      }
      setSpeakingTranscript(transcript.trim());
    };
    rec.onerror = () => {
      setIsRecording(false);
      toast({ title: 'Voice capture interrupted; you can type your response below.', type: 'info' });
    };
    recognitionRef.current = rec;
    recordStartRef.current = Date.now();
    setInputMode('speech');
    setIsRecording(true);
    rec.start();
  };

  const history = historyData?.items || [];
  const pagination = historyData?.pagination;
  const activeReport = latestResult || history[0] || null;

  const trend = [...history]
    .reverse()
    .map((h, i) => ({ name: `#${i + 1}`, overall: h.overallScore, writing: h.writingScore }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">English Communication Practice</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Grammar, vocabulary, reading, written clarity, and speaking fluency practice before placement interviews.
        </p>
      </div>

      <Card className="border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-500/10">
        <CardContent className="p-4 flex items-center gap-2.5 text-xs">
          <Info className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
          <span>
            {template?.notice ||
              'All English scores are practice assessments to support interview readiness, not certified proficiency scores.'}
          </span>
        </CardContent>
      </Card>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'test', label: 'Practice Assessment', icon: BookOpenCheck },
          { id: 'reports', label: `Reports & Trends (${pagination?.total ?? history.length})` },
        ]}
      />

      {tab === 'test' && (
        <>
          {loadingTemplate || !template ? (
            <SkeletonCard />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitMutation.mutate();
              }}
              className="space-y-6"
            >
              {/* A. Grammar */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">A. Grammar</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {template.grammar.map((q, idx) => (
                    <div key={q.id} className="space-y-2">
                      <p className="text-sm font-semibold">
                        {idx + 1}. {q.prompt}
                      </p>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {q.options.map((opt) => (
                          <label
                            key={opt}
                            className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs cursor-pointer ${
                              grammarAnswers[q.id] === opt
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 font-semibold'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              checked={grammarAnswers[q.id] === opt}
                              onChange={() => setGrammarAnswers({ ...grammarAnswers, [q.id]: opt })}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* B. Vocabulary */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">B. Vocabulary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {template.vocabulary.map((q, idx) => (
                    <div key={q.id} className="space-y-2">
                      <p className="text-sm font-semibold">
                        {idx + 1}. {q.prompt}
                      </p>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {q.options.map((opt) => (
                          <label
                            key={opt}
                            className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs cursor-pointer ${
                              vocabularyAnswers[q.id] === opt
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 font-semibold'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              checked={vocabularyAnswers[q.id] === opt}
                              onChange={() =>
                                setVocabularyAnswers({ ...vocabularyAnswers, [q.id]: opt })
                              }
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* C. Reading Comprehension */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">C. Reading Comprehension</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 text-sm leading-relaxed">
                    {template.reading.passage}
                  </p>
                  {template.reading.questions.map((q, idx) => (
                    <div key={q.id} className="space-y-2">
                      <p className="text-sm font-semibold">
                        {idx + 1}. {q.prompt}
                      </p>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {q.options.map((opt) => (
                          <label
                            key={opt}
                            className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs cursor-pointer ${
                              readingAnswers[q.id] === opt
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 font-semibold'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              checked={readingAnswers[q.id] === opt}
                              onChange={() => setReadingAnswers({ ...readingAnswers, [q.id]: opt })}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* D. Written Communication */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">D. Written Communication</CardTitle>
                  <CardDescription>{template.writingPrompt}</CardDescription>
                </CardHeader>
                <CardContent>
                  <textarea
                    rows={4}
                    value={writingResponse}
                    onChange={(e) => setWritingResponse(e.target.value)}
                    placeholder="Write your response here..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
                  />
                </CardContent>
              </Card>

              {/* E. Spoken Communication */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">E. Spoken Communication (Voice or Typed Fallback)</CardTitle>
                  <CardDescription>{template.speakingPrompt}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    {speechSupported ? (
                      <Button
                        type="button"
                        variant={isRecording ? 'danger' : 'outline'}
                        size="sm"
                        onClick={toggleRecording}
                      >
                        {isRecording ? (
                          <>
                            <MicOff className="h-4 w-4" aria-hidden="true" />
                            Stop Recording
                          </>
                        ) : (
                          <>
                            <Mic className="h-4 w-4" aria-hidden="true" />
                            Speak with Web Speech API
                          </>
                        )}
                      </Button>
                    ) : (
                      <Badge variant="neutral">Browser voice API unavailable — typed fallback active</Badge>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={speakingTranscript}
                    onChange={(e) => {
                      setSpeakingTranscript(e.target.value);
                      if (!isRecording) setInputMode('typed');
                    }}
                    placeholder="Live speech transcript appears here, or type your spoken introduction..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
                  />
                </CardContent>
              </Card>

              <Button type="submit" size="lg" loading={submitMutation.isPending}>
                <Send className="h-4 w-4" aria-hidden="true" />
                Submit Practice Assessment
              </Button>
            </form>
          )}
        </>
      )}

      {tab === 'reports' && (
        <div className="space-y-6">
          {trend.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Practice Progress Over Time</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                    <XAxis dataKey="name" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Line type="monotone" dataKey="overall" name="Practice Overall" stroke="#4f46e5" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="writing" name="Writing" stroke="#f59e0b" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {activeReport && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <Stat label="Practice Overall" value={`${activeReport.overallScore}/100`} badge="Practice Only" badgeVariant="amber" />
                <Stat label="Grammar" value={`${activeReport.grammarScore ?? 0}%`} />
                <Stat label="Vocabulary" value={`${activeReport.vocabularyScore ?? 0}%`} />
                <Stat label="Reading" value={`${activeReport.readingScore ?? 0}%`} />
                <Stat label="Writing" value={`${activeReport.writingScore ?? 0}%`} />
              </div>

              <Card>
                <CardContent className="p-5 space-y-2 text-xs">
                  <p className="font-bold text-sm">Speaking Indicators ({activeReport.speakingIndicators?.inputMode || 'typed'})</p>
                  <p>
                    Pace: <strong>{activeReport.speakingIndicators?.wordsPerMinute ?? 0} WPM</strong> &bull;
                    Filler words: <strong>{activeReport.speakingIndicators?.fillerWordsCount ?? 0}</strong> &bull;
                    Avg pause: <strong>{activeReport.speakingIndicators?.avgPauseSeconds ?? 0}s</strong> &bull;
                    Vocab variety: <strong>{activeReport.speakingIndicators?.vocabularyVariety ?? 0}%</strong>
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 pt-1">{activeReport.feedback}</p>
                </CardContent>
              </Card>
            </div>
          )}

          {loadingHistory ? (
            <SkeletonCard />
          ) : history.length === 0 ? (
            <EmptyState title="No English practice reports yet" />
          ) : (
            <div className="space-y-2.5">
              {history.map((h) => (
                <Card key={h.id}>
                  <CardContent className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">Practice Score: {h.overallScore}/100</span>
                        <Badge variant="primary">Band {h.cefrLevel} (Practice)</Badge>
                        {h.isSample && <Badge variant="amber">Sample data</Badge>}
                      </div>
                      <p className="text-slate-500 mt-0.5">{new Date(h.createdAt).toLocaleString()}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setLatestResult(h)}>
                      View Breakdown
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
