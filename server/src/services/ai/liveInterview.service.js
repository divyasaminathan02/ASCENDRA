import { z } from 'zod';
import {
  Company,
  LiveInterviewSession,
  StudyPlan,
  Task,
} from '../../models/index.js';
import { generateStructuredJson } from './geminiClient.js';
import { PROMPT_TEMPLATES } from './promptTemplates.js';
import { retrieveKnowledgeContext } from './rag.service.js';
import { computeTurnScoreFromRubric } from './interviewEngine.service.js';
import { analyzeSpeakingIndicators } from './englishAssessment.service.js';

const FILLER_WORDS = ['um', 'uh', 'like', 'basically', 'actually', 'literally', 'you know'];
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'was', 'were',
  'are', 'you', 'your', 'into', 'they', 'their', 'about', 'there', 'which',
  'when', 'what', 'where', 'would', 'could', 'should', 'also', 'then', 'than',
  'because', 'while', 'using', 'used', 'more', 'some', 'very', 'just', 'like',
]);

const LIVE_FALLBACK_QUESTIONS = {
  hr: [
    {
      question: 'Tell me about a time you collaborated across differences to deliver a team project on time.',
      focusSkill: 'Teamwork & Communication',
      rubric: 'STAR structure, personal ownership, active listening, measurable team outcome',
    },
    {
      question: 'Why are you excited about this role, and how do your strengths fit our engineering culture?',
      focusSkill: 'Role Alignment & Motivation',
      rubric: 'Specific alignment with role responsibilities, authentic reflection, clear strengths',
    },
    {
      question: 'Describe a mistake or setback in college or a project and what process you changed afterward.',
      focusSkill: 'Ownership & Growth Mindset',
      rubric: 'Accountability without blaming others, root-cause insight, concrete improvement applied',
    },
  ],
  technical: [
    {
      question: 'Explain how database indexing improves read performance and what trade-offs it creates for writes and storage.',
      focusSkill: 'Databases & Indexing',
      rubric: 'B-tree/index lookup mechanics, write amplification, storage cost, selective index design',
    },
    {
      question: 'Walk me through how you would design authentication using short-lived JWTs and httpOnly refresh cookies safely.',
      focusSkill: 'Backend Security & Auth',
      rubric: 'Stateless verification vs revocation, XSS/CSRF mitigations, token rotation',
    },
    {
      question: 'How would you diagnose and optimize a React dashboard experiencing slow re-renders with large lists?',
      focusSkill: 'Frontend Performance',
      rubric: 'Profiling first, memoization vs virtualization, state colocation, network debouncing',
    },
  ],
  behavioral: [
    {
      question: 'Tell me about a situation where requirements changed unexpectedly close to a demo or deadline.',
      focusSkill: 'Adaptability Under Pressure',
      rubric: 'Situation-Task-Action-Result clarity, prioritization trade-offs, stakeholder communication',
    },
    {
      question: 'Describe a time you had to learn an unfamiliar tool or framework quickly to unblock a project.',
      focusSkill: 'Rapid Learning & Execution',
      rubric: 'Structured learning strategy, verification steps, tangible deliverable',
    },
    {
      question: 'Share an example where you noticed an edge case or risk others missed and how you handled it.',
      focusSkill: 'Proactive Problem Ownership',
      rubric: 'Early detection, evidence-based communication, practical mitigation',
    },
  ],
  project: [
    {
      question: 'Walk me through your flagship project architecture—data flow, key schema decisions, and why you chose that stack.',
      focusSkill: 'System Architecture & Ownership',
      rubric: 'Clear component boundaries, justified tech choices, personal vs team contributions',
    },
    {
      question: 'What was the toughest bottleneck or bug you debugged in that project, and how did you verify the fix?',
      focusSkill: 'Debugging & Verification',
      rubric: 'Hypothesis-driven debugging, instrumentation/metrics, regression prevention',
    },
    {
      question: 'If 10x more concurrent users hit your project tomorrow, what component would saturate first and how would you scale it?',
      focusSkill: 'Scalability & Trade-offs',
      rubric: 'Bottleneck identification, caching/queue/DB scaling options, cost vs complexity trade-offs',
    },
  ],
  general: [
    {
      question: 'Introduce yourself and walk me through one engineering decision you are proud of from your recent work.',
      focusSkill: 'Communication & Core Engineering',
      rubric: 'Concise background summary, technical depth on chosen decision, clear impact',
    },
    {
      question: 'When designing an API endpoint used by multiple client screens, how do you balance payload size, latency, and maintainability?',
      focusSkill: 'API Design & Pragmatism',
      rubric: 'Pagination/projection, error contracts, caching headers, versioning awareness',
    },
    {
      question: 'How do you approach testing and code review before marking a feature production-ready?',
      focusSkill: 'Engineering Rigor',
      rubric: 'Unit/integration coverage, edge cases, input validation, observability',
    },
  ],
};

const openingSchema = z.object({
  greeting: z.string().min(5),
  question: z.string().min(5),
  focusSkill: z.string().default('Core Placement'),
  rubric: z.string().default('Clarity, structure, accuracy, and relevance'),
  isFollowUp: z.boolean().default(false),
});

const nextQuestionSchema = z.object({
  transitionPhrase: z.string().default('Thank you for sharing that.'),
  question: z.string().min(5),
  focusSkill: z.string().default('Core Placement'),
  rubric: z.string().default('Clarity, structure, accuracy, and relevance'),
  isFollowUp: z.boolean().default(false),
});

const liveEvalSchema = z.object({
  rubricScores: z.object({
    technicalAccuracy: z.number().min(0).max(10).default(6),
    depth: z.number().min(0).max(10).default(6),
    problemSolving: z.number().min(0).max(10).default(6),
    structure: z.number().min(0).max(10).default(6),
    clarity: z.number().min(0).max(10).default(6),
    communication: z.number().min(0).max(10).default(6),
    relevance: z.number().min(0).max(10).default(6),
    specificity: z.number().min(0).max(10).default(6),
    architecture: z.number().min(0).max(10).default(6),
    ownership: z.number().min(0).max(10).default(6),
    tradeOffs: z.number().min(0).max(10).default(6),
  }),
  explanation: z.string().min(5),
  strengths: z.array(z.string()).default([]),
  missingPoints: z.array(z.string()).default([]),
  suggestedImprovements: z.array(z.string()).default([]),
  strongerExample: z.string().default(''),
  areasToPractice: z.array(z.string()).default([]),
});

export function computeLiveRubricScore({ interviewType = 'general', rubricScores = {} }) {
  if (interviewType === 'project') {
    const dims = [
      rubricScores.architecture,
      rubricScores.ownership,
      rubricScores.tradeOffs,
      rubricScores.clarity,
      rubricScores.specificity,
      rubricScores.relevance,
    ];
    const valid = dims.map((v) => Math.min(10, Math.max(0, Number(v) || 0)));
    return Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10);
  }

  return computeTurnScoreFromRubric({
    category: interviewType,
    rubricScores: {
      technicalCorrectness: Number(rubricScores.technicalAccuracy ?? 6),
      depth: Number(rubricScores.depth ?? 6),
      relevance: Number(rubricScores.relevance ?? 6),
      clarity: Number(rubricScores.clarity ?? 6),
      communication: Number(rubricScores.communication ?? 6),
      problemSolving: Number(rubricScores.problemSolving ?? 6),
      specificity: Number(rubricScores.specificity ?? 6),
      structure: Number(rubricScores.structure ?? 6),
    },
  });
}

export function analyzeTurnCommunication({
  transcript = '',
  durationSeconds = 30,
  pauseCount = 0,
  measurablePauseDurationSeconds = 0,
  inputMode = 'hybrid',
}) {
  const base = analyzeSpeakingIndicators({ transcript, durationSeconds, pauseCount, inputMode });
  const words = String(transcript || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const wordCount = words.length;
  const fillerWordPercent =
    wordCount > 0 ? Number(((base.fillerWordsCount / wordCount) * 100).toFixed(1)) : 0;

  return {
    wordsPerMinute: base.wordsPerMinute,
    wordCount,
    fillerWordCount: base.fillerWordsCount,
    fillerWordPercent,
    avgPauseSeconds:
      pauseCount > 0 && measurablePauseDurationSeconds > 0
        ? Number((measurablePauseDurationSeconds / pauseCount).toFixed(2))
        : base.avgPauseSeconds,
    vocabularyVariety: base.vocabularyVariety,
    fluencyScore: base.fluencyScore,
  };
}

export function aggregateSessionCommunication(turns = []) {
  if (!turns.length) {
    return {
      wordsPerMinute: 0,
      totalWords: 0,
      fillerWordCount: 0,
      fillerWordPercent: 0,
      avgAnswerLengthWords: 0,
      speakingDurationSeconds: 0,
      measurablePauseDurationSeconds: 0,
      avgPauseSeconds: 0,
      vocabularyVariety: 0,
      repeatedWords: [],
      clarityIndicator: 0,
      methodologyNote:
        'No candidate responses recorded yet. Communication metrics calculate pace, filler frequency, measurable speaking/pause duration, and lexical variety from session transcripts without accent penalties.',
    };
  }

  const combinedText = turns.map((t) => String(t.finalAnswer || t.editedTranscript || t.transcript || '')).join(' ').trim();
  const words = combinedText.split(/\s+/).filter(Boolean);
  const totalWords = words.length;
  const speakingDurationSeconds = turns.reduce((acc, t) => acc + Math.max(0, Number(t.durationSeconds) || 0), 0);
  const measurablePauseDurationSeconds = Number(
    turns.reduce((acc, t) => acc + Math.max(0, Number(t.measurablePauseDurationSeconds) || 0), 0).toFixed(2)
  );
  const totalPauses = turns.reduce((acc, t) => acc + Math.max(0, Number(t.pauseCount) || 0), 0);

  const lower = combinedText.toLowerCase();
  let fillerWordCount = 0;
  for (const filler of FILLER_WORDS) {
    const matches = lower.match(new RegExp(`\\b${filler}\\b`, 'g'));
    if (matches) fillerWordCount += matches.length;
  }
  const leadingSoMatches = lower.match(/\bso\b(?=\s*,|\s+um|\s+uh|\s+i\b|\s+we\b)/g);
  if (leadingSoMatches) fillerWordCount += leadingSoMatches.length;

  const wordFreq = new Map();
  for (const raw of words) {
    const clean = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (clean.length < 4 || STOP_WORDS.has(clean)) continue;
    wordFreq.set(clean, (wordFreq.get(clean) || 0) + 1);
  }
  const repeatedWords = Array.from(wordFreq.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => ({ word, count }));

  const safeMinutes = Math.max(0.25, (speakingDurationSeconds || totalWords * 0.45) / 60);
  const wordsPerMinute = Math.round(totalWords / safeMinutes);
  const fillerWordPercent = totalWords > 0 ? Number(((fillerWordCount / totalWords) * 100).toFixed(1)) : 0;
  const avgAnswerLengthWords = Math.round(totalWords / turns.length);
  const uniqueClean = new Set(
    words.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean)
  );
  const vocabularyVariety =
    totalWords > 0 ? Math.min(100, Math.round((uniqueClean.size / totalWords) * 135)) : 0;
  const avgPauseSeconds =
    totalPauses > 0 && measurablePauseDurationSeconds > 0
      ? Number((measurablePauseDurationSeconds / totalPauses).toFixed(2))
      : 0;

  const paceFactor =
    totalWords === 0
      ? 0
      : wordsPerMinute >= 100 && wordsPerMinute <= 165
        ? 88
        : wordsPerMinute >= 75
          ? 74
          : 58;
  const clarityIndicator = Math.max(
    0,
    Math.min(100, Math.round(paceFactor - Math.min(25, fillerWordPercent * 2.5) + vocabularyVariety * 0.12))
  );

  return {
    wordsPerMinute,
    totalWords,
    fillerWordCount,
    fillerWordPercent,
    avgAnswerLengthWords,
    speakingDurationSeconds: Math.round(speakingDurationSeconds),
    measurablePauseDurationSeconds,
    avgPauseSeconds,
    vocabularyVariety,
    repeatedWords,
    clarityIndicator,
    methodologyNote:
      'Practice communication metrics measure speaking pace (WPM), filler-word frequency, average response length, measurable pauses (only when timed), and lexical variety from the session transcript—never accent or dialect.',
  };
}

function deterministicLiveEval({ interviewType, question, answer }) {
  const trimmed = String(answer || '').trim();
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const hasStructure = /\b(first|second|because|therefore|for example|situation|action|result|trade-off|index|cache|latency|scale)\b/i.test(
    trimmed
  );
  const hasMetrics = /\b(\d+%|\d+ms|\d+\s*(users|requests|tables|rows|seconds|minutes))\b/i.test(trimmed);
  const base = words < 10 ? 3 : words < 30 ? 5 : hasStructure && hasMetrics ? 8 : hasStructure ? 7 : 6;

  const rubricScores = {
    technicalAccuracy: base,
    depth: words >= 35 ? base : Math.max(2, base - 2),
    problemSolving: base,
    structure: hasStructure ? Math.min(10, base + 1) : Math.max(3, base - 1),
    clarity: hasStructure ? Math.min(10, base + 1) : base,
    communication: base,
    relevance: words >= 10 ? Math.min(10, base + 1) : 3,
    specificity: hasMetrics ? Math.min(10, base + 1) : Math.max(3, base - 1),
    architecture: hasStructure ? base : Math.max(3, base - 1),
    ownership: /\b(i built|i designed|i implemented|i debugged|my role|i owned)\b/i.test(trimmed)
      ? Math.min(10, base + 1)
      : Math.max(4, base - 1),
    tradeOffs: /\b(trade-off|tradeoff|however|whereas|instead|downside|cost)\b/i.test(trimmed)
      ? Math.min(10, base + 1)
      : Math.max(3, base - 2),
  };

  return {
    rubricScores,
    explanation: `Evaluated with ASCENDRA ${interviewType.toUpperCase()} rubric (${words} words${
      hasStructure ? ', organized flow' : ', could benefit from clearer structure'
    }).`,
    strengths: [
      words >= 30 ? 'Provided substantive detail beyond a surface-level reply.' : 'Kept the response direct.',
      ...(hasStructure ? ['Used clear reasoning connectors or STAR-style sequencing.'] : []),
      ...(hasMetrics ? ['Included concrete numbers or measurable impact.'] : []),
    ],
    missingPoints: [
      ...(words < 35 ? ['Elaborate further on implementation details and outcomes.'] : []),
      ...(!hasMetrics ? ['Quantify impact (latency, users, accuracy, or time saved) where possible.'] : []),
      ...(!hasStructure ? ['Structure clearly: Situation -> Action -> Result or Problem -> Trade-off.'] : []),
    ],
    suggestedImprovements: [
      'Open with a crisp 1-sentence thesis before diving into technical or behavioral steps.',
      'Highlight one concrete trade-off or alternative you considered and why you rejected it.',
    ],
    strongerExample: `For "${question.slice(0, 70)}...", start with the core approach in 15 seconds, explain one measurable implementation choice, and conclude with the verified result or trade-off.`,
    areasToPractice: [
      interviewType === 'project'
        ? 'System Architecture & Trade-off Framing'
        : interviewType === 'hr' || interviewType === 'behavioral'
          ? 'STAR Storytelling with Measurable Impact'
          : 'Structured Technical Explanations',
    ],
  };
}

function buildQuestionFromRagOrFallback({ interviewType, difficulty, ragResults, askedQuestions }) {
  const normalizedAsked = new Set(askedQuestions.map((q) => q.trim().toLowerCase()));
  const retrievedQuestion = ragResults.find((doc) => {
    const raw = String(doc.content || doc.text || doc.snippet || '').trim();
    return doc.sourceType === 'question' && raw && !normalizedAsked.has(raw.toLowerCase());
  });

  if (retrievedQuestion) {
    const rawText = String(retrievedQuestion.content || retrievedQuestion.text || retrievedQuestion.snippet || '');
    const cleanText = rawText.replace(/^Question:\s*/i, '').split('\n')[0].trim();
    return {
      question: cleanText,
      skill: retrievedQuestion.topic || 'Placement Prep',
      difficulty: retrievedQuestion.difficulty || difficulty,
      rubric: 'Accuracy, clarity, depth, and real-world trade-offs grounded in reported round patterns.',
      isAiGenerated: false,
      sourceLabel: `Reported Question (${retrievedQuestion.companyName || retrievedQuestion.sourceTitle || retrievedQuestion.source || 'College KB'})`,
    };
  }

  const pool = LIVE_FALLBACK_QUESTIONS[interviewType] || LIVE_FALLBACK_QUESTIONS.general;
  const candidate =
    pool.find((item) => !normalizedAsked.has(item.question.toLowerCase())) ||
    pool[askedQuestions.length % pool.length];

  return {
    question: candidate.question,
    skill: candidate.focusSkill,
    difficulty,
    rubric: candidate.rubric,
    isAiGenerated: true,
    sourceLabel: 'AI-Generated Practice Question',
  };
}

export async function startLiveInterviewSession({ collegeId, userId, config, consentRecords }) {
  let companyName = config.companyName || 'General Placement Prep';
  let companyId = config.companyId || undefined;
  if (companyId) {
    const company = await Company.findOne({ _id: companyId, collegeId }).lean();
    if (company) {
      companyName = company.name;
    } else {
      companyId = undefined;
    }
  }

  const rag = await retrieveKnowledgeContext({
    collegeId,
    userId,
    query: `${companyName} ${config.targetRole} ${config.interviewType} ${config.difficulty} interview questions`,
    companyName: config.companyId ? companyName : undefined,
    role: config.targetRole,
    difficulty: config.difficulty,
    topK: 4,
  });

  const ragContextText = rag.results
    .map(
      (r, i) =>
        `[${i + 1}] (${r.sourceType} | ${r.companyName || r.sourceTitle || r.source || 'College KB'}) ${String(
          r.content || r.text || ''
        )}`
    )
    .join('\n');

  const opening = await generateStructuredJson({
    serviceName: 'live_interview_open',
    systemPrompt: PROMPT_TEMPLATES.liveInterviewOpening.system,
    userPrompt: PROMPT_TEMPLATES.liveInterviewOpening.user({
      companyName,
      targetRole: config.targetRole,
      interviewType: config.interviewType,
      difficulty: config.difficulty,
      ragContext: ragContextText,
    }),
    schema: openingSchema,
    userId,
    collegeId,
    fallbackFn: () => {
      const picked = buildQuestionFromRagOrFallback({
        interviewType: config.interviewType,
        difficulty: config.difficulty,
        ragResults: rag.results,
        askedQuestions: [],
      });
      return {
        greeting: `Welcome to your ASCENDRA ${config.interviewType} interview room for ${config.targetRole}${
          companyName ? ` (${companyName})` : ''
        }. Take your time, speak or type naturally, and we will walk through ${config.questionCount} focused questions together.`,
        question: picked.question,
        focusSkill: picked.skill,
        rubric: picked.rubric,
        isFollowUp: false,
      };
    },
  });

  const retrievedQuestionMatch = rag.results.find((doc) => {
    const rawText = String(doc.content || doc.text || '').replace(/^Question:\s*/i, '');
    return (
      doc.sourceType === 'question' &&
      rawText.length >= 8 &&
      opening.data.question.toLowerCase().includes(rawText.slice(0, 28).toLowerCase())
    );
  });

  const formattedSources = rag.results.map((r) => ({
    title: r.sourceTitle || r.title || 'Knowledge Base',
    sourceType: r.sourceType,
    source: r.source || r.sourceTitle || 'College KB',
    companyName: r.companyName || '',
    snippet: String(r.content || r.text || r.snippet || '').slice(0, 220),
    score: r.score || 0,
  }));

  const firstQuestion = {
    index: 0,
    question: opening.data.question,
    category: config.interviewType,
    skill: opening.data.focusSkill,
    difficulty: config.difficulty,
    rubric: opening.data.rubric,
    isFollowUp: false,
    isAiGenerated: !retrievedQuestionMatch,
    sourceLabel: retrievedQuestionMatch
      ? `Previously Reported (${retrievedQuestionMatch.companyName || retrievedQuestionMatch.source})`
      : 'AI-Generated Practice Question',
    retrievedSources: formattedSources.slice(0, 3),
    askedAt: new Date(),
  };

  const session = await LiveInterviewSession.create({
    collegeId,
    userId,
    companyId,
    companyName,
    targetRole: config.targetRole,
    interviewType: config.interviewType,
    difficulty: config.difficulty,
    durationMinutes: config.durationMinutes,
    questionCount: config.questionCount,
    preferredVoice: config.preferredVoice || '',
    mode: config.mode || 'hybrid',
    status: 'active',
    startedAt: new Date(),
    interviewerGreeting: opening.data.greeting,
    ragSources: formattedSources,
    questions: [firstQuestion],
    transcript: [
      { speaker: 'ai', text: opening.data.greeting },
      { speaker: 'ai', text: firstQuestion.question },
    ],
    consentRecords: {
      cameraConsent: Boolean(consentRecords?.cameraConsent),
      micConsent: Boolean(consentRecords?.micConsent),
      visionConsent: Boolean(consentRecords?.visionConsent),
      recordingConsent: Boolean(consentRecords?.recordingConsent),
      transcriptStorageConsent: consentRecords?.transcriptStorageConsent !== false,
      consentedAt: new Date(),
    },
    aiMode: opening.aiMode,
    isSample: false,
  });

  return {
    session,
    currentQuestion: firstQuestion,
    ragRetrievalMode: rag.retrievalMode,
  };
}

export async function submitLiveInterviewAnswer({
  session,
  userId,
  collegeId,
  questionIndex,
  transcript,
  editedTranscript,
  inputMode = 'hybrid',
  durationSeconds = 30,
  pauseCount = 0,
  measurablePauseDurationSeconds = 0,
}) {
  const questionItem =
    session.questions.find((q) => q.index === questionIndex) ||
    session.questions[session.questions.length - 1];
  const targetIndex = questionItem.index;
  const finalAnswer = String(editedTranscript || transcript || '').trim();

  const ragContext = session.ragSources
    .map((s) => `[${s.sourceType} | ${s.companyName || s.source}] ${s.snippet}`)
    .join('\n');

  const evalRes = await generateStructuredJson({
    serviceName: 'live_answer_eval',
    systemPrompt: PROMPT_TEMPLATES.liveAnswerEvaluation.system,
    userPrompt: PROMPT_TEMPLATES.liveAnswerEvaluation.user({
      interviewType: session.interviewType,
      question: questionItem.question,
      answer: finalAnswer,
      targetRole: session.targetRole,
      rubric: questionItem.rubric,
      ragContext,
    }),
    schema: liveEvalSchema,
    userId,
    collegeId,
    fallbackFn: () =>
      deterministicLiveEval({
        interviewType: session.interviewType,
        question: questionItem.question,
        answer: finalAnswer,
      }),
  });

  const turnScore = computeLiveRubricScore({
    interviewType: session.interviewType,
    rubricScores: evalRes.data.rubricScores,
  });

  const turnSpeechMetrics = analyzeTurnCommunication({
    transcript: finalAnswer,
    durationSeconds,
    pauseCount,
    measurablePauseDurationSeconds,
    inputMode,
  });

  const turnTranscript = {
    questionIndex: targetIndex,
    question: questionItem.question,
    transcript: String(transcript || finalAnswer),
    editedTranscript: String(editedTranscript || ''),
    finalAnswer,
    inputMode,
    startedAt: questionItem.askedAt || new Date(),
    submittedAt: new Date(),
    durationSeconds,
    pauseCount,
    measurablePauseDurationSeconds,
  };

  const turnEvaluation = {
    questionIndex: targetIndex,
    category: session.interviewType,
    score: turnScore,
    rubricScores: evalRes.data.rubricScores,
    explanation: evalRes.data.explanation,
    strengths: evalRes.data.strengths,
    missingPoints: evalRes.data.missingPoints,
    suggestedImprovements: evalRes.data.suggestedImprovements,
    strongerExample: evalRes.data.strongerExample,
    areasToPractice: evalRes.data.areasToPractice,
    turnSpeechMetrics,
  };

  const existingTurnIdx = session.transcripts.findIndex((t) => t.questionIndex === targetIndex);
  if (existingTurnIdx >= 0) {
    session.transcripts[existingTurnIdx] = turnTranscript;
  } else {
    session.transcripts.push(turnTranscript);
  }

  const existingEvalIdx = session.answerEvaluations.findIndex((e) => e.questionIndex === targetIndex);
  if (existingEvalIdx >= 0) {
    session.answerEvaluations[existingEvalIdx] = turnEvaluation;
  } else {
    session.answerEvaluations.push(turnEvaluation);
  }

  session.transcript.push({ speaker: 'candidate', text: finalAnswer });
  session.communicationMetrics = aggregateSessionCommunication(session.transcripts);

  let nextQuestion = null;
  let transitionPhrase = 'Thank you—that gives me clear context.';
  const askedQuestions = session.questions.map((q) => q.question);

  if (session.questions.length < session.questionCount) {
    const nextRes = await generateStructuredJson({
      serviceName: 'live_interview_next',
      systemPrompt: PROMPT_TEMPLATES.liveInterviewNextQuestion.system,
      userPrompt: PROMPT_TEMPLATES.liveInterviewNextQuestion.user({
        companyName: session.companyName,
        targetRole: session.targetRole,
        interviewType: session.interviewType,
        difficulty: session.difficulty,
        lastQuestion: questionItem.question,
        lastAnswer: finalAnswer,
        lastScore: turnScore,
        ragContext,
        askedQuestions,
      }),
      schema: nextQuestionSchema,
      userId,
      collegeId,
      fallbackFn: () => {
        const picked = buildQuestionFromRagOrFallback({
          interviewType: session.interviewType,
          difficulty: session.difficulty,
          ragResults: session.ragSources.map((s) => ({
            ...s,
            text: s.snippet,
          })),
          askedQuestions,
        });
        return {
          transitionPhrase:
            turnScore >= 75
              ? 'Strong explanation—let us build on that with the next question.'
              : 'Thanks for walking through your thinking. Let us move to the next area.',
          question: picked.question,
          focusSkill: picked.skill,
          rubric: picked.rubric,
          isFollowUp: turnScore < 55 && session.questions.length % 2 === 1,
        };
      },
    });

    transitionPhrase = nextRes.data.transitionPhrase;
    nextQuestion = {
      index: session.questions.length,
      question: nextRes.data.question,
      category: session.interviewType,
      skill: nextRes.data.focusSkill,
      difficulty: session.difficulty,
      rubric: nextRes.data.rubric,
      isFollowUp: Boolean(nextRes.data.isFollowUp),
      isAiGenerated: true,
      sourceLabel: 'AI-Generated Adaptive Follow-Up / Next Question',
      retrievedSources: session.ragSources.slice(0, 3),
      askedAt: new Date(),
    };
    session.questions.push(nextQuestion);
    session.transcript.push({ speaker: 'ai', text: `${transitionPhrase} ${nextQuestion.question}` });
  }

  await session.save();

  return {
    evaluation: turnEvaluation,
    transitionPhrase,
    nextQuestion,
    communicationMetrics: session.communicationMetrics,
    isFinalQuestionAnswered: session.answerEvaluations.length >= session.questionCount,
  };
}

export function sanitizeVisualMetrics(input = {}, consentGiven = false) {
  if (!consentGiven || !input || !input.enabled) {
    return {
      enabled: false,
      framesAnalyzed: 0,
      faceVisibilityPercent: 0,
      inFramePercent: 0,
      facingCameraPercent: 0,
      headStabilityScore: 0,
      lightingStatus: 'not_measured',
      smileFrequencyPercent: 0,
      observations: ['Visual presentation analysis was not enabled for this session.'],
      limitationsNote:
        'Visual presentation observations measure only camera framing, head orientation stability, visibility, and ambient lighting locally in your browser. They never infer emotion, honesty, intelligence, or hiring suitability.',
    };
  }

  const faceVis = Math.min(100, Math.max(0, Math.round(Number(input.faceVisibilityPercent) || 0)));
  const inFrame = Math.min(100, Math.max(0, Math.round(Number(input.inFramePercent) || 0)));
  const facing = Math.min(100, Math.max(0, Math.round(Number(input.facingCameraPercent) || 0)));
  const stability = Math.min(100, Math.max(0, Math.round(Number(input.headStabilityScore) || 0)));
  const smile = Math.min(100, Math.max(0, Math.round(Number(input.smileFrequencyPercent) || 0)));
  const lighting = ['good', 'dim', 'bright', 'variable', 'not_measured'].includes(input.lightingStatus)
    ? input.lightingStatus
    : 'not_measured';

  const observations = [];
  observations.push(
    faceVis >= 80
      ? `Face clearly visible in ${faceVis}% of sampled frames.`
      : `Face remained visible in ${faceVis}% of sampled frames—adjust camera height so your head and shoulders stay centered.`
  );
  observations.push(
    facing >= 70
      ? `Maintained steady forward camera orientation (${facing}% of frames).`
      : `Forward camera alignment was ${facing}%—looking near the webcam lens helps simulate eye contact.`
  );
  if (lighting === 'dim') {
    observations.push('Lighting appeared dim during portions of the session—a front desk lamp can improve visibility.');
  } else if (lighting === 'bright') {
    observations.push('Strong backlighting or high brightness detected—diffused front light avoids glare.');
  } else if (lighting === 'good') {
    observations.push('Ambient lighting stayed clear and balanced throughout.');
  }

  return {
    enabled: true,
    framesAnalyzed: Math.max(0, Math.round(Number(input.framesAnalyzed) || 0)),
    faceVisibilityPercent: faceVis,
    inFramePercent: inFrame,
    facingCameraPercent: facing,
    headStabilityScore: stability,
    lightingStatus: lighting,
    smileFrequencyPercent: smile,
    observations,
    limitationsNote:
      'Visual presentation observations measure only camera framing, head orientation stability, visibility, and ambient lighting locally in your browser. They never infer emotion, honesty, intelligence, or hiring suitability.',
  };
}

export async function completeLiveInterviewSession({
  session,
  visualPresentationMetrics,
  screenShareUsed,
}) {
  if (typeof screenShareUsed === 'boolean') {
    session.screenShareUsed = screenShareUsed;
  }

  session.visualPresentationMetrics = sanitizeVisualMetrics(
    visualPresentationMetrics || session.visualPresentationMetrics,
    Boolean(session.consentRecords?.visionConsent)
  );
  session.communicationMetrics = aggregateSessionCommunication(session.transcripts);

  const evals = session.answerEvaluations || [];
  const overallAnswerScore = evals.length
    ? Math.round(evals.reduce((sum, e) => sum + e.score, 0) / evals.length)
    : 0;

  const techTurnAvg = Math.round(
    evals.reduce((sum, e) => sum + (e.rubricScores?.technicalAccuracy || 0) * 10, 0) /
      Math.max(1, evals.length)
  );
  const hrTurnAvg = Math.round(
    evals.reduce((sum, e) => sum + (e.rubricScores?.structure || 0) * 10, 0) /
      Math.max(1, evals.length)
  );
  const projectTurnAvg = Math.round(
    evals.reduce((sum, e) => sum + (e.rubricScores?.architecture || 0) * 10, 0) /
      Math.max(1, evals.length)
  );

  const strongestAreas = Array.from(new Set(evals.flatMap((e) => e.strengths || []))).slice(0, 4);
  const weakestAreas = Array.from(new Set(evals.flatMap((e) => e.missingPoints || []))).slice(0, 4);
  const practiceTopics = Array.from(new Set(evals.flatMap((e) => e.areasToPractice || []))).slice(0, 4);
  const priorityImprovements = Array.from(
    new Set(evals.flatMap((e) => e.suggestedImprovements || []))
  ).slice(0, 3);

  const suggestedTasks = (practiceTopics.length ? practiceTopics : ['Structured Interview Practice'])
    .slice(0, 3)
    .map((topic, idx) => ({
      title: `Practice: ${topic} (${session.companyName || session.targetRole})`,
      topic,
      category:
        session.interviewType === 'hr' || session.interviewType === 'behavioral' ? 'english' : 'mock',
      priority: idx === 0 ? 'high' : 'medium',
    }));

  const recommendedNextSteps = [
    ...(priorityImprovements.length
      ? priorityImprovements.slice(0, 2)
      : ['Review weakest question rubrics and practice concise 90-second answers.']),
    ...(session.communicationMetrics.fillerWordPercent > 4
      ? ['Do a 2-minute timed speaking drill focusing on replacing filler words with brief pauses.']
      : []),
    'Add the generated follow-up drills below directly into your Study Planner.',
  ];

  session.reportSummary = {
    overallAnswerScore,
    technicalScore: techTurnAvg,
    hrBehavioralScore: hrTurnAvg,
    projectExplanationScore: projectTurnAvg,
    strongestAreas: strongestAreas.length
      ? strongestAreas
      : ['Completed live interview session and reflected on responses'],
    weakestAreas: weakestAreas.length ? weakestAreas : ['Add deeper trade-offs and quantified examples'],
    priorityImprovements: priorityImprovements.length
      ? priorityImprovements
      : ['Use concise 1-sentence thesis statements before supporting details.'],
    recommendedNextSteps,
    suggestedTasks,
    aiSummary: `Completed ${evals.length} of ${session.questionCount} questions in ${session.interviewType} mode for ${session.targetRole}. Answer-quality rubric average: ${overallAnswerScore}%. Communication pace: ${session.communicationMetrics.wordsPerMinute} WPM (reported separately from answer rubric).`,
    generatedAt: new Date(),
  };

  session.metrics = {
    clarityScore: session.communicationMetrics.clarityIndicator || overallAnswerScore,
    confidenceScore: overallAnswerScore,
    relevanceScore: overallAnswerScore,
    fillerWordsCount: session.communicationMetrics.fillerWordCount || 0,
  };

  session.status = 'completed';
  session.endedAt = new Date();
  await session.save();
  return session;
}

export async function syncLiveReportTasks({ collegeId, userId, session }) {
  const suggested = session.reportSummary?.suggestedTasks || [];
  if (!suggested.length) {
    return { createdTasks: [] };
  }

  let plan = await StudyPlan.findOne({ collegeId, userId, status: 'active' }).sort({ createdAt: -1 });
  if (!plan) {
    plan = await StudyPlan.create({
      collegeId,
      userId,
      companyId: session.companyId,
      companyName: session.companyName,
      title: `Live Interview Prep — ${session.companyName || session.targetRole}`,
      targetRole: session.targetRole,
      focusAreas: suggested.map((s) => s.topic),
      source: 'ASCENDRA Live Interview Report',
      isSample: false,
    });
  }

  const dueBase = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  const createdTasks = await Task.insertMany(
    suggested.map((item, idx) => ({
      collegeId,
      userId,
      studyPlanId: plan._id,
      title: item.title,
      description: `Recommended from Live Interview session (${session.interviewType} • ${session.targetRole}). Focus topic: ${item.topic}.`,
      category: ['dsa', 'resume', 'mock', 'core_cs', 'english', 'application'].includes(item.category)
        ? item.category
        : 'mock',
      dsaTopic: item.topic,
      priority: item.priority || 'medium',
      status: 'todo',
      dueDate: new Date(dueBase.getTime() + idx * 24 * 60 * 60 * 1000),
      estimatedMinutes: 30,
      source: 'ASCENDRA Live Interview Report',
      isSample: false,
    }))
  );

  return { studyPlanId: plan._id, createdTasks };
}

export function compareLiveSessions({ sessionA, sessionB }) {
  const scoreA = sessionA.reportSummary?.overallAnswerScore || 0;
  const scoreB = sessionB.reportSummary?.overallAnswerScore || 0;
  const wpmA = sessionA.communicationMetrics?.wordsPerMinute || 0;
  const wpmB = sessionB.communicationMetrics?.wordsPerMinute || 0;
  const fillerA = sessionA.communicationMetrics?.fillerWordPercent || 0;
  const fillerB = sessionB.communicationMetrics?.fillerWordPercent || 0;
  const visA = sessionA.visualPresentationMetrics?.enabled
    ? sessionA.visualPresentationMetrics.facingCameraPercent
    : null;
  const visB = sessionB.visualPresentationMetrics?.enabled
    ? sessionB.visualPresentationMetrics.facingCameraPercent
    : null;

  return {
    sessions: [sessionA, sessionB],
    deltas: {
      overallAnswerScoreDelta: scoreB - scoreA,
      wordsPerMinuteDelta: wpmB - wpmA,
      fillerPercentDelta: Number((fillerB - fillerA).toFixed(1)),
      facingCameraPercentDelta: visA !== null && visB !== null ? visB - visA : null,
    },
    methodologyNote:
      'Comparison keeps answer-quality rubric scores, communication pace/filler metrics, and optional visual framing metrics strictly separate.',
  };
}
