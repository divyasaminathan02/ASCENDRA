import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  GitCompareArrows,
  Mic,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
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
  Stat,
} from '@/components/ui';
import { downloadLiveReportPdf } from '@/utils/reportPdf';

const PIE_COLORS = ['#10b981', '#6366f1', '#f59e0b'];

export function LiveReportView({
  session,
  history = [],
  comparisonData,
  compareIds,
  setCompareIds,
  onSelectSession,
  onCompareSessions,
  onSyncTasks,
  isSyncingTasks,
  onDeleteSession,
  isDeleting,
  onStartNew,
  onOpenPrivacy,
  localRecordingUrl,
  isLoadingSession,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  if (isLoadingSession) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!session) {
    return (
      <Card>
        <CardContent className="p-8">
          <EmptyState
            icon={FileText}
            title="No Live Interview Report Selected"
            description="Complete a live practice interview or pick a past session below to review detailed rubric, speech, and optional framing feedback."
            action={
              <Button onClick={onStartNew}>
                <Plus className="mr-1.5 h-4 w-4" />
                Start New Live Interview
              </Button>
            }
          />
          {report.recommendedNextSteps?.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <h4 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                Recommended Next Steps
              </h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                {report.recommendedNextSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  const report = session.reportSummary || {};
  const comm = session.communicationMetrics || {};
  const vis = session.visualPresentationMetrics || {};
  const evals = session.answerEvaluations || [];

  const questionChartData = evals.map((ev, idx) => ({
    label: `Q${idx + 1}`,
    score: ev.score,
    wpm: ev.turnSpeechMetrics?.wordsPerMinute || 0,
  }));

  const distributionCounts = [
    { name: 'Strong (80+)', value: evals.filter((e) => e.score >= 80).length },
    { name: 'Solid (60-79)', value: evals.filter((e) => e.score >= 60 && e.score < 80).length },
    { name: 'Focus (<60)', value: evals.filter((e) => e.score < 60).length },
  ].filter((d) => d.value > 0);

  const commChartData = [
    { metric: 'Pace (WPM)', value: comm.wordsPerMinute || 0 },
    { metric: 'Lexical Variety %', value: comm.vocabularyVariety || 0 },
    { metric: 'Clarity Index %', value: comm.clarityIndicator || 0 },
  ];

  const completedHistory = history.filter((s) => s.status === 'completed');
  const progressData = [...completedHistory]
    .reverse()
    .map((item, idx) => ({
      session: `#${idx + 1}`,
      date: new Date(item.createdAt).toLocaleDateString(),
      answerScore: item.reportSummary?.overallAnswerScore || 0,
      wpm: item.communicationMetrics?.wordsPerMinute || 0,
    }));

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onStartNew}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              Back to Setup
            </Button>
            {session.isSample && <Badge variant="warning">Sample data</Badge>}
            <Badge variant="primary">{String(session.interviewType || 'general').toUpperCase()}</Badge>
            <Badge variant="neutral">{session.difficulty}</Badge>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Live Interview Report — {session.companyName || 'General Prep'} ({session.targetRole})
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Completed {new Date(session.endedAt || session.createdAt).toLocaleString()} • Separate metrics for answer rubrics, communication indicators, and optional visual framing.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={onOpenPrivacy}>
            <Eye className="mr-1.5 h-4 w-4" />
            Scoring Policy
          </Button>
          <Button variant="secondary" size="sm" onClick={() => downloadLiveReportPdf(session)}>
            <Download className="mr-1.5 h-4 w-4" />
            Download PDF
          </Button>
          <Button
            size="sm"
            loading={isSyncingTasks}
            onClick={() => onSyncTasks(session._id)}
          >
            <CalendarPlus className="mr-1.5 h-4 w-4" />
            Add Tasks to Study Planner
          </Button>
          {confirmDeleteId === session._id ? (
            <div className="flex items-center gap-1">
              <Button
                variant="danger"
                size="sm"
                loading={isDeleting}
                onClick={() => {
                  onDeleteSession(session._id);
                  setConfirmDeleteId(null);
                }}
              >
                Confirm Delete
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button variant="danger" size="sm" onClick={() => setConfirmDeleteId(session._id)}>
              <Trash2 className="mr-1.5 h-4 w-4" />
              Delete Session
            </Button>
          )}
        </div>
      </div>

      {/* Local Recording Preview if captured in this browser session */}
      {localRecordingUrl && (
        <Card className="border-indigo-200 dark:border-indigo-900/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Video className="h-4 w-4 text-indigo-500" />
              Local Browser Recording (Stored on Your Device Only)
            </CardTitle>
            <CardDescription>
              This video never leaves your browser unless you choose to download it below.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <video src={localRecordingUrl} controls className="max-h-72 w-full rounded-xl bg-black" />
            <a
              href={localRecordingUrl}
              download={`ascendra-live-interview-${session._id}.webm`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Download className="h-4 w-4" />
              Download Local Video (.webm)
            </a>
          </CardContent>
        </Card>
      )}

      {/* 1. Answer Quality & Rubric Scores */}
      <Card>
        <CardHeader>
          <CardTitle>1. Answer Quality & Rubric Evaluation</CardTitle>
          <CardDescription>{report.aiSummary || 'Scored strictly against technical, behavioral, or project architecture rubrics.'}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Overall Answer Rubric" value={`${report.overallAnswerScore ?? 0}%`} />
            <Stat label="Technical Accuracy" value={`${report.technicalScore ?? 0}%`} />
            <Stat label="HR / Structure" value={`${report.hrBehavioralScore ?? 0}%`} />
            <Stat label="Project Architecture" value={`${report.projectExplanationScore ?? 0}%`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Question-by-Question Answer Rubric Score
              </p>
              <div className="h-60 w-full">
                {questionChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={questionChartData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="label" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Bar dataKey="score" name="Rubric Score (%)" fill="#6366f1" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState title="No evaluated turns yet" description="Answer questions to chart scores." />
                )}
              </div>
            </div>

            <div className="lg:col-span-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Performance Distribution
              </p>
              <div className="h-60 w-full">
                {distributionCounts.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={distributionCounts}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={78}
                        paddingAngle={4}
                      >
                        {distributionCounts.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState title="No distribution data" description="Complete at least 1 answer." />
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <h4 className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Strongest Areas</h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                {(report.strongestAreas || []).map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
              <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                Top 3 Priority Improvements & Weakest Areas
              </h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                {(report.priorityImprovements || []).slice(0, 3).map((s, idx) => (
                  <li key={`imp-${idx}`}>{s}</li>
                ))}
                {(report.weakestAreas || []).slice(0, 2).map((w, idx) => (
                  <li key={`weak-${idx}`}>Focus gap: {w}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Topic-wise Strengths & Progression Timeline */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Topic-Wise Performance Breakdown
              </h4>
              <div className="mt-2 space-y-2">
                {(session.questions || []).map((q, idx) => {
                  const ev = evals.find((e) => e.questionIndex === q.index);
                  const score = ev?.score ?? 0;
                  return (
                    <div key={`topic-${q.index}`} className="text-xs">
                      <div className="mb-1 flex justify-between">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {q.skill || `Question ${idx + 1}`}
                        </span>
                        <span className="font-semibold">{score}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            score >= 75 ? 'bg-emerald-500' : score >= 55 ? 'bg-indigo-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${score}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Interview Progression Timeline
              </h4>
              <ol className="mt-2 space-y-2 border-l-2 border-indigo-200 pl-3 dark:border-indigo-900">
                {(session.questions || []).map((q, idx) => {
                  const ev = evals.find((e) => e.questionIndex === q.index);
                  const tr = (session.transcripts || []).find((t) => t.questionIndex === q.index);
                  return (
                    <li key={`tl-${q.index}`} className="text-xs">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        Step {idx + 1}: {q.skill || q.category} {q.isFollowUp ? '(Follow-up)' : ''} —{' '}
                        {ev ? `${ev.score}%` : 'Unanswered'}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {tr
                          ? `Responded in ${tr.durationSeconds || 0}s (${tr.inputMode}) • ${
                              ev?.turnSpeechMetrics?.wordCount || 0
                            } words`
                          : 'No response recorded'}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
          {report.recommendedNextSteps?.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <h4 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                Recommended Next Steps
              </h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                {report.recommendedNextSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Communication Practice Metrics + 3. Visual Presentation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-indigo-500" />
              2. Communication Practice Metrics
            </CardTitle>
            <CardDescription>{comm.methodologyNote}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label="Speaking Pace" value={`${comm.wordsPerMinute ?? 0} WPM`} />
              <Stat label="Filler Words" value={`${comm.fillerWordCount ?? 0} (${comm.fillerWordPercent ?? 0}%)`} />
              <Stat label="Avg Answer Length" value={`${comm.avgAnswerLengthWords ?? 0} words`} />
              <Stat label="Speaking Time" value={`${comm.speakingDurationSeconds ?? 0}s`} />
              <Stat label="Measurable Pauses" value={`${comm.measurablePauseDurationSeconds ?? 0}s`} />
              <Stat label="Lexical Variety" value={`${comm.vocabularyVariety ?? 0}%`} />
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={commChartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="metric" width={115} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#0ea5e9" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {comm.repeatedWords?.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Most Repeated Words
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {comm.repeatedWords.map((rw) => (
                    <Badge key={rw.word} variant="neutral">
                      {rw.word} ({rw.count}x)
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-indigo-500" />
              3. Visual Presentation Observations (Optional)
            </CardTitle>
            <CardDescription>{vis.limitationsNote}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {vis.enabled ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Stat label="Face Visibility" value={`${vis.faceVisibilityPercent ?? 0}%`} />
                  <Stat label="In Frame" value={`${vis.inFramePercent ?? 0}%`} />
                  <Stat label="Facing Camera" value={`${vis.facingCameraPercent ?? 0}%`} />
                  <Stat label="Head Stability" value={`${vis.headStabilityScore ?? 0}%`} />
                  <Stat label="Lighting Check" value={String(vis.lightingStatus || 'not_measured').toUpperCase()} />
                  <Stat label="Smile Frequency" value={`${vis.smileFrequencyPercent ?? 0}%`} />
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {(vis.observations || []).map((obs, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                      <span>{obs}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <EmptyState
                icon={Video}
                title="Visual Analysis Not Enabled"
                description="Camera framing feedback was turned off or skipped for this session—your technical and communication evaluation was unaffected."
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Per-Question Transcript & Rubric Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Question-Wise Feedback, Transcripts & Model Examples</CardTitle>
          <CardDescription>
            Sources explicitly distinguish previously reported placement questions from AI-generated practice follow-ups.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {(session.questions || []).map((q, idx) => {
            const ev = evals.find((e) => e.questionIndex === q.index);
            const tr = (session.transcripts || []).find((t) => t.questionIndex === q.index);
            return (
              <div
                key={q.index}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">Q{idx + 1}</Badge>
                    <Badge variant={q.isAiGenerated ? 'neutral' : 'success'}>{q.sourceLabel}</Badge>
                    {q.skill && <Badge variant="neutral">{q.skill}</Badge>}
                  </div>
                  <Badge variant={ev?.score >= 75 ? 'success' : ev?.score >= 55 ? 'warning' : 'danger'}>
                    Rubric Score: {ev?.score ?? 0}%
                  </Badge>
                </div>

                <h4 className="mt-2 font-semibold text-slate-900 dark:text-white">{q.question}</h4>
                {tr?.finalAnswer && (
                  <p className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                    <strong>Your Response ({tr.inputMode}):</strong> {tr.finalAnswer}
                  </p>
                )}
                {ev?.explanation && (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{ev.explanation}</p>
                )}
                {ev?.strongerExample && (
                  <p className="mt-2 text-xs text-indigo-700 dark:text-indigo-300">
                    <strong>Model Structure Example:</strong> {ev.strongerExample}
                  </p>
                )}
              </div>
            );
          })}
          {report.recommendedNextSteps?.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <h4 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                Recommended Next Steps
              </h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                {report.recommendedNextSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Progress Trend & 2-Session Comparison */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Progress Across Live Sessions</CardTitle>
            <CardDescription>Track answer rubric average across your recent sessions.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              {progressData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={progressData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="session" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="answerScore"
                      name="Answer Score %"
                      stroke="#6366f1"
                      fill="#6366f1"
                      fillOpacity={0.2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState title="No completed history yet" description="Complete 2+ live sessions to see trend." />
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GitCompareArrows className="h-5 w-5 text-indigo-500" />
              Compare Two Sessions
            </CardTitle>
            <CardDescription>Select any two past reports to view separate score and communication deltas.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <Select
                label="Baseline Session A"
                value={compareIds.a}
                onChange={(e) => setCompareIds((p) => ({ ...p, a: e.target.value }))}
              >
                <option value="">Choose session A</option>
                {completedHistory.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.isSample ? '[SAMPLE] ' : ''}
                    {item.companyName} ({item.reportSummary?.overallAnswerScore ?? 0}%)
                  </option>
                ))}
              </Select>

              <Select
                label="Comparison Session B"
                value={compareIds.b}
                onChange={(e) => setCompareIds((p) => ({ ...p, b: e.target.value }))}
              >
                <option value="">Choose session B</option>
                {completedHistory.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.isSample ? '[SAMPLE] ' : ''}
                    {item.companyName} ({item.reportSummary?.overallAnswerScore ?? 0}%)
                  </option>
                ))}
              </Select>
            </div>

            <Button
              size="sm"
              variant="secondary"
              disabled={!compareIds.a || !compareIds.b || compareIds.a === compareIds.b}
              onClick={() => onCompareSessions(compareIds.a, compareIds.b)}
            >
              Compare Selected Sessions
            </Button>

            {comparisonData?.deltas && (
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                  <div className="text-slate-500">Answer Rubric Delta</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {comparisonData.deltas.overallAnswerScoreDelta >= 0 ? '+' : ''}
                    {comparisonData.deltas.overallAnswerScoreDelta}%
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                  <div className="text-slate-500">Pace Delta</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {comparisonData.deltas.wordsPerMinuteDelta >= 0 ? '+' : ''}
                    {comparisonData.deltas.wordsPerMinuteDelta} WPM
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                  <div className="text-slate-500">Filler Word % Delta</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {comparisonData.deltas.fillerPercentDelta >= 0 ? '+' : ''}
                    {comparisonData.deltas.fillerPercentDelta}%
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                  <div className="text-slate-500">Camera Alignment Delta</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {comparisonData.deltas.facingCameraPercentDelta === null
                      ? 'N/A'
                      : `${comparisonData.deltas.facingCameraPercentDelta >= 0 ? '+' : ''}${
                          comparisonData.deltas.facingCameraPercentDelta
                        }%`}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Saved Sessions List */}
      <Card>
        <CardHeader>
          <CardTitle>Saved Live Interview History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2">
            {history.map((item) => (
              <button
                key={item._id}
                type="button"
                onClick={() => onSelectSession(item._id)}
                className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                  item._id === session._id
                    ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/30'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <span>{item.companyName}</span>
                    {item.isSample && <Badge variant="warning">Sample</Badge>}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {item.targetRole} • {item.interviewType} • {new Date(item.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <Badge variant="primary">
                  {item.status === 'completed'
                    ? `${item.reportSummary?.overallAnswerScore ?? 0}%`
                    : item.status}
                </Badge>
              </button>
            ))}
          </div>
          {report.recommendedNextSteps?.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <h4 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                Recommended Next Steps
              </h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                {report.recommendedNextSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
