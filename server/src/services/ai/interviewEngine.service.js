import { z } from 'zod';
import { Company, MockInterview } from '../../models/index.js';
import { generateStructuredJson } from './geminiClient.js';
import { PROMPT_TEMPLATES } from './promptTemplates.js';
import { retrieveKnowledgeContext } from './rag.service.js';

const FALLBACK_BANK = {
  technical: [
    'Explain how indexing improves database query latency and what write trade-offs it introduces.',
    'How would you structure authentication using short-lived JWTs and httpOnly refresh tokens?',
    'Describe how you would debug a slow React page that re-renders unnecessarily.',
    'Compare horizontal vs vertical scaling for a high-traffic REST API.',
  ],
  hr: [
    'Tell me about a time you disagreed with a teammate and how you reached consensus.',
    'Why are you interested in this role, and what motivates your engineering work?',
    'Describe a mistake you made on a project and what you changed afterward.',
  ],
  behavioral: [
    'Describe a time you had to learn a new technology quickly under a tight deadline.',
    'Tell me about a situation where requirements changed late in a project.',
    'How do you prioritize tasks when multiple deadlines overlap?',
  ],
  project: [
    'Walk me through your most impactful project: architecture, database schema, and key trade-offs.',
    'What was the hardest bug or bottleneck you solved in your project, and how did you verify the fix?',
    'If 10x more users joined your project tomorrow, what would break first and why?',
  ],
  problem_solving: [
    'Given an array of meeting intervals, how would you merge overlapping intervals in optimal time?',
    'How would you design a rate limiter that allows 20 requests per minute per user?',
    'How would you detect a cycle in a directed dependency graph?',
  ],
  system_design: [
    'Design a URL shortener supporting analytics and high read throughput.',
    'How would you design a real-time notification service for college placement drives?',
  ],
};

const questionSchema = z.object({
  question: z.string().min(5),
  isFollowUp: z.boolean().default(false),
  focusTopic: z.string().default('General'),
});

const evalSchema = z.object({
  rubricScores: z.object({
    technicalCorrectness: z.number().min(0).max(10),
    depth: z.number().min(0).max(10),
    relevance: z.number().min(0).max(10),
    clarity: z.number().min(0).max(10),
    communication: z.number().min(0).max(10),
    problemSolving: z.number().min(0).max(10),
    specificity: z.number().min(0).max(10),
    structure: z.number().min(0).max(10),
  }),
  explanation: z.string().min(5),
  strengths: z.array(z.string()).default([]),
  missingPoints: z.array(z.string()).default([]),
  suggestedImprovedAnswer: z.string().default(''),
  areasToPractice: z.array(z.string()).default([]),
});

export function computeTurnScoreFromRubric({ category, rubricScores }) {
  const isBehavioral = category === 'hr' || category === 'behavioral';
  const dims = isBehavioral
    ? [
        rubricScores.structure,
        rubricScores.relevance,
        rubricScores.specificity,
        rubricScores.clarity,
        rubricScores.communication,
      ]
    : [
        rubricScores.technicalCorrectness,
        rubricScores.depth,
        rubricScores.relevance,
        rubricScores.clarity,
        rubricScores.communication,
        rubricScores.problemSolving,
      ];

  const valid = dims.map((v) => Math.min(10, Math.max(0, Number(v) || 0)));
  const avg = valid.reduce((a, b) => a + b, 0) / valid.length;
  return Math.round(avg * 10);
}

function deterministicRubricFallback({ answer, category }) {
  const trimmed = String(answer || '').trim();
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const hasDetail = words >= 35;
  const hasStructure = /\b(first|second|because|therefore|for example|result|trade-off|complexity)\b/i.test(
    trimmed
  );
  const base = words < 8 ? 3 : words < 25 ? 5 : hasDetail && hasStructure ? 8 : 7;

  const rubricScores = {
    technicalCorrectness: base,
    depth: hasDetail ? base : Math.max(2, base - 2),
    relevance: words >= 8 ? base + 1 : 3,
    clarity: hasStructure ? Math.min(10, base + 1) : base,
    communication: base,
    problemSolving: base,
    specificity: hasDetail ? base : Math.max(2, base - 1),
    structure: hasStructure ? Math.min(10, base + 1) : Math.max(3, base - 1),
  };

  return {
    rubricScores,
    explanation: `Evaluated via ${
      category === 'hr' || category === 'behavioral' ? 'HR/Behavioral' : 'Technical'
    } rubric (${words} words${hasStructure ? ', clear logical structure' : ''}).`,
    strengths: [
      words >= 25 ? 'Provides meaningful context rather than a one-line reply.' : 'Concise response.',
      ...(hasStructure ? ['Uses clear reasoning connectors or examples.'] : []),
    ],
    missingPoints: [
      ...(words < 35 ? ['Expand with concrete examples, trade-offs, or measurable outcomes.'] : []),
      ...(!hasStructure ? ['Structure with Situation -> Action -> Result or Problem -> Trade-off.'] : []),
    ],
    suggestedImprovedAnswer:
      'Start with a 1-sentence direct summary, explain your reasoning or architecture step by step, and close with a concrete result or edge case.',
    areasToPractice: ['Structured STAR / trade-off storytelling'],
  };
}

export async function startMockInterviewSession({
  userId,
  collegeId,
  companyId,
  companyName = 'General Practice',
  targetRole = 'Software Engineer',
  category = 'technical',
  difficulty = 'medium',
  questionCount = 5,
  durationMinutes = 20,
}) {
  const company = companyId ? await Company.findOne({ _id: companyId, collegeId }).lean() : null;
  const resolvedCompanyName = company?.name || companyName;

  const rag = await retrieveKnowledgeContext({
    collegeId,
    query: `${resolvedCompanyName} ${targetRole} ${category} interview questions`,
    companyName: company?.name || '',
    role: targetRole,
    difficulty,
    topK: 4,
    userId,
  });

  const ragContext = rag.results.map((r) => `[${r.sourceType}] ${r.sourceTitle}: ${r.content}`).join('\n');

  const firstQ = await generateStructuredJson({
    serviceName: 'interview_generation',
    systemPrompt: PROMPT_TEMPLATES.interviewQuestion.system,
    userPrompt: PROMPT_TEMPLATES.interviewQuestion.user({
      companyName: resolvedCompanyName,
      targetRole,
      category,
      difficulty,
      ragContext,
      historySummary: 'Opening question of the interview.',
    }),
    schema: questionSchema,
    userId,
    collegeId,
    fallbackFn: () => {
      const bank = FALLBACK_BANK[category] || FALLBACK_BANK.technical;
      return { question: bank[0], isFollowUp: false, focusTopic: category };
    },
  });

  const session = await MockInterview.create({
    collegeId,
    userId,
    companyId: company?._id,
    companyName: resolvedCompanyName,
    targetRole,
    type: category,
    difficulty,
    questionCount,
    durationMinutes,
    status: 'in_progress',
    ragSources: rag.results.map((r) => ({
      sourceType: r.sourceType,
      title: r.sourceTitle,
      snippet: r.content.slice(0, 180),
    })),
    turns: [
      {
        index: 0,
        question: firstQ.data.question,
        category,
        isFollowUp: false,
        isAiGenerated: firstQ.aiMode === 'gemini',
        sourceLabel:
          firstQ.aiMode === 'gemini'
            ? 'AI-Generated Practice Question (RAG-informed)'
            : 'Curated Practice Question',
      },
    ],
    aiMode: firstQ.aiMode,
  });

  return session;
}

export async function submitMockInterviewAnswer({
  interviewId,
  userId,
  collegeId,
  answer,
}) {
  const session = await MockInterview.findOne({ _id: interviewId, collegeId, userId });
  if (!session) return null;

  const currentTurn = session.turns[session.turns.length - 1];
  if (!currentTurn) return null;

  const ragContext = (session.ragSources || []).map((s) => `${s.title}: ${s.snippet}`).join('\n');

  const evalRes = await generateStructuredJson({
    serviceName: 'interview_evaluation',
    systemPrompt: PROMPT_TEMPLATES.interviewEvaluation.system,
    userPrompt: PROMPT_TEMPLATES.interviewEvaluation.user({
      category: session.type,
      question: currentTurn.question,
      answer,
      targetRole: session.targetRole,
      ragContext,
    }),
    schema: evalSchema,
    userId,
    collegeId,
    fallbackFn: () => deterministicRubricFallback({ answer, category: session.type }),
  });

  const score = computeTurnScoreFromRubric({
    category: session.type,
    rubricScores: evalRes.data.rubricScores,
  });

  currentTurn.answer = answer;
  currentTurn.rubricScores = evalRes.data.rubricScores;
  currentTurn.score = score;
  currentTurn.explanation = evalRes.data.explanation;
  currentTurn.strengths = evalRes.data.strengths;
  currentTurn.missingPoints = evalRes.data.missingPoints;
  currentTurn.suggestedImprovedAnswer = evalRes.data.suggestedImprovedAnswer;
  currentTurn.areasToPractice = evalRes.data.areasToPractice;
  currentTurn.answeredAt = new Date();

  const answeredCount = session.turns.filter((t) => t.answer).length;
  const shouldContinue = answeredCount < session.questionCount && session.status === 'in_progress';

  if (shouldContinue) {
    const historySummary = session.turns
      .map((t, i) => `Q${i + 1}: ${t.question}\nA${i + 1}: ${t.answer} (Score: ${t.score}/100)`)
      .join('\n\n');

    const nextQ = await generateStructuredJson({
      serviceName: 'interview_generation',
      systemPrompt: PROMPT_TEMPLATES.interviewQuestion.system,
      userPrompt: PROMPT_TEMPLATES.interviewQuestion.user({
        companyName: session.companyName,
        targetRole: session.targetRole,
        category: session.type,
        difficulty: session.difficulty,
        ragContext,
        historySummary,
      }),
      schema: questionSchema,
      userId,
      collegeId,
      fallbackFn: () => {
        const bank = FALLBACK_BANK[session.type] || FALLBACK_BANK.technical;
        return {
          question:
            answeredCount === 1 && currentTurn.score < 70
              ? `Follow-up: Can you walk through a concrete example or edge case for "${currentTurn.question.slice(
                  0,
                  60
                )}..."?`
              : bank[answeredCount % bank.length],
          isFollowUp: answeredCount === 1 && currentTurn.score < 70,
          focusTopic: session.type,
        };
      },
    });

    session.turns.push({
      index: session.turns.length,
      question: nextQ.data.question,
      category: session.type,
      isFollowUp: Boolean(nextQ.data.isFollowUp),
      isAiGenerated: nextQ.aiMode === 'gemini',
      sourceLabel:
        nextQ.aiMode === 'gemini'
          ? 'AI-Generated Practice Question'
          : 'Curated Practice Question',
    });
  } else {
    finalizeSessionMetrics(session);
  }

  await session.save();
  return session;
}

export function finalizeSessionMetrics(session) {
  const answeredTurns = (session.turns || []).filter((t) => Boolean(t.answer));
  const overallScore = answeredTurns.length
    ? Math.round(answeredTurns.reduce((sum, t) => sum + (t.score || 0), 0) / answeredTurns.length)
    : 0;

  const techTurns = answeredTurns.map((t) =>
    Math.round(((t.rubricScores?.technicalCorrectness || 0) + (t.rubricScores?.depth || 0)) * 5)
  );
  const commTurns = answeredTurns.map((t) =>
    Math.round(((t.rubricScores?.clarity || 0) + (t.rubricScores?.communication || 0)) * 5)
  );

  session.overallScore = overallScore;
  session.technicalScore = techTurns.length
    ? Math.round(techTurns.reduce((a, b) => a + b, 0) / techTurns.length)
    : 0;
  session.communicationScore = commTurns.length
    ? Math.round(commTurns.reduce((a, b) => a + b, 0) / commTurns.length)
    : 0;

  session.strengths = Array.from(
    new Set(answeredTurns.flatMap((t) => t.strengths || []))
  ).slice(0, 5);
  session.areasToImprove = Array.from(
    new Set(answeredTurns.flatMap((t) => t.missingPoints || []))
  ).slice(0, 5);
  session.suggestedTasks = Array.from(
    new Set(answeredTurns.flatMap((t) => t.areasToPractice || []))
  ).slice(0, 5);
  session.feedbackSummary = `Completed ${answeredTurns.length} question(s) for ${session.targetRole} (${session.companyName}). Overall rubric score: ${overallScore}/100.`;
  session.status = 'completed';
  session.endedAt = new Date();
  return session;
}

export async function endMockInterviewSession({ interviewId, userId, collegeId }) {
  const session = await MockInterview.findOne({ _id: interviewId, collegeId, userId });
  if (!session) return null;
  finalizeSessionMetrics(session);
  await session.save();
  return session;
}
