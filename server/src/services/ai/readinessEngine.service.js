import { z } from 'zod';
import {
  Company,
  ResumeReport,
  SkillAssessment,
  Task,
  User,
} from '../../models/index.js';
import { generateStructuredJson } from './geminiClient.js';
import { PROMPT_TEMPLATES } from './promptTemplates.js';
import { normalizeSkillList, normalizeSkillName } from './skillTaxonomy.service.js';

export const DEFAULT_READINESS_WEIGHTS = {
  requiredSkillCoverage: 0.35,
  demonstratedSkillPerformance: 0.45,
  assessmentConsistency: 0.2,
};

const CURATED_SKILL_QUESTIONS = [
  {
    prompt: 'What is the worst-case time complexity of looking up a key in a balanced Binary Search Tree (BST)?',
    type: 'mcq',
    topic: 'Trees',
    skill: 'Trees',
    difficulty: 'easy',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    correctAnswer: 'O(log n)',
    rubric: 'Balanced BST height is logarithmic in number of nodes.',
    explanation: 'A balanced BST such as an AVL or Red-Black tree maintains height O(log n).',
  },
  {
    prompt: 'Which HTTP status code best represents an authenticated user lacking permission to access a resource?',
    type: 'mcq',
    topic: 'REST APIs',
    skill: 'REST APIs',
    difficulty: 'easy',
    options: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Not Found'],
    correctAnswer: '403 Forbidden',
    rubric: 'Distinguish 401 authentication missing vs 403 authorization forbidden.',
    explanation: '401 indicates missing or invalid authentication; 403 indicates insufficient permissions.',
  },
  {
    prompt: 'In React, why should list items use stable unique keys instead of array indices when items can be reordered?',
    type: 'short',
    topic: 'React Rendering',
    skill: 'React',
    difficulty: 'medium',
    options: [],
    correctAnswer: 'Stable keys help React reconcile DOM nodes accurately and preserve component state across reorders.',
    rubric: 'reconciliation, state, index, reorder, identity',
    explanation: 'Array index keys cause React to reuse state for the wrong item when rows are inserted or reordered.',
  },
  {
    prompt: 'Write or explain a SQL query approach to find the second highest distinct salary in an Employees table.',
    type: 'coding',
    topic: 'SQL Queries',
    skill: 'SQL',
    difficulty: 'medium',
    options: [],
    correctAnswer: 'SELECT MAX(salary) FROM Employees WHERE salary < (SELECT MAX(salary) FROM Employees); or DENSE_RANK().',
    rubric: 'max, distinct, dense_rank, subquery, limit, offset',
    explanation: 'Filtering below MAX(salary) or using DENSE_RANK handles duplicate top salaries cleanly.',
  },
  {
    prompt: 'Scenario: Your Node.js Express endpoint slows down during peak traffic due to repeated identical MongoDB lookups. What two optimizations would you apply first?',
    type: 'scenario',
    topic: 'Backend Performance',
    skill: 'Node.js',
    difficulty: 'medium',
    options: [],
    correctAnswer: 'Add compound MongoDB indexes on query filters and introduce short-TTL caching (e.g., Redis) plus lean() projections.',
    rubric: 'index, cache, redis, projection, lean, pagination',
    explanation: 'Indexes eliminate collection scans and caching reduces repetitive database round-trips.',
  },
  {
    prompt: 'What does ACID stand for in relational databases, and why does Isolation matter during concurrent updates?',
    type: 'short',
    topic: 'DBMS Transactions',
    skill: 'DBMS',
    difficulty: 'medium',
    options: [],
    correctAnswer: 'Atomicity, Consistency, Isolation, Durability. Isolation prevents dirty reads and race conditions between concurrent transactions.',
    rubric: 'atomicity, consistency, isolation, durability, concurrent, dirty read',
    explanation: 'Isolation guarantees concurrent transactions do not corrupt intermediate state.',
  },
  {
    prompt: 'When designing a RAG pipeline, why do we chunk documents before generating embeddings?',
    type: 'short',
    topic: 'RAG Architecture',
    skill: 'RAG',
    difficulty: 'medium',
    options: [],
    correctAnswer: 'Chunking respects embedding token limits and retrieves focused, relevant passages instead of diluting semantic vectors.',
    rubric: 'token limit, context, retrieval, semantic, focus, precision',
    explanation: 'Smaller chunks yield sharper embeddings and precise citations in LLM prompts.',
  },
  {
    prompt: 'Which data structure is most suitable for Breadth-First Search (BFS) shortest path in an unweighted graph?',
    type: 'mcq',
    topic: 'Graphs',
    skill: 'Graphs',
    difficulty: 'easy',
    options: ['Stack', 'Queue', 'Min-Heap', 'Trie'],
    correctAnswer: 'Queue',
    rubric: 'FIFO queue visits nodes level by level.',
    explanation: 'A FIFO queue ensures nodes are explored in increasing distance from the source.',
  },
  {
    prompt: 'In JavaScript, what is the difference between microtasks (Promises) and macrotasks (setTimeout) in the event loop?',
    type: 'short',
    topic: 'JavaScript Runtime',
    skill: 'JavaScript',
    difficulty: 'medium',
    options: [],
    correctAnswer: 'Microtasks drain completely after the current call stack before the next macrotask runs.',
    rubric: 'microtask, promise, macrotask, queue, call stack, event loop',
    explanation: 'All pending microtasks execute immediately after the current synchronous frame before timers.',
  },
  {
    prompt: 'Explain how Python generators save memory compared to returning a full list for large datasets.',
    type: 'short',
    topic: 'Python Memory',
    skill: 'Python',
    difficulty: 'easy',
    options: [],
    correctAnswer: 'Generators yield items lazily one at a time instead of allocating the entire sequence in memory.',
    rubric: 'yield, lazy, iterator, memory, stream',
    explanation: 'Lazy evaluation keeps memory usage O(1) while iterating over large streams.',
  },
];

export function computeReadinessEvaluation({
  requiredSkills = [],
  claimedSkills = [],
  assessments = [],
  weights = DEFAULT_READINESS_WEIGHTS,
}) {
  const normalizedRequired = normalizeSkillList(requiredSkills);
  const normalizedClaimed = normalizeSkillList(claimedSkills);
  const claimedLower = new Set(normalizedClaimed.map((s) => s.toLowerCase()));

  // Track demonstrated performance per skill from completed SkillAssessments
  const skillScores = new Map();
  let totalEvaluatedQuestions = 0;

  for (const assessment of assessments) {
    if (assessment.status && assessment.status !== 'completed') continue;
    const qs = assessment.questions || [];
    if (qs.length > 0) {
      totalEvaluatedQuestions += qs.length;
      for (const q of qs) {
        const canonical = normalizeSkillName(q.skill || assessment.topic);
        if (!canonical) continue;
        const pct = q.maxPoints > 0 ? Math.round((q.scoreEarned / q.maxPoints) * 100) : 0;
        if (!skillScores.has(canonical)) skillScores.set(canonical, []);
        skillScores.get(canonical).push(pct);
      }
    } else if (assessment.topic) {
      totalEvaluatedQuestions += 1;
      const canonical = normalizeSkillName(assessment.topic);
      const pct =
        assessment.maxScore > 0 ? Math.round((assessment.score / assessment.maxScore) * 100) : 0;
      if (canonical) {
        if (!skillScores.has(canonical)) skillScores.set(canonical, []);
        skillScores.get(canonical).push(pct);
      }
    }
  }

  const demonstratedSkills = [];
  for (const [skill, scores] of skillScores.entries()) {
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    demonstratedSkills.push({
      skill,
      averageScore: avg,
      attempts: scores.length,
      proven: avg >= 60,
    });
  }

  const demonstratedMap = new Map(
    demonstratedSkills.map((d) => [d.skill.toLowerCase(), d])
  );

  // Target required list falls back to claimed skills if role has none
  const targetList = normalizedRequired.length ? normalizedRequired : normalizedClaimed;

  let coveredCount = 0;
  let provenCount = 0;
  const skillComparison = [];

  for (const reqSkill of targetList) {
    const key = reqSkill.toLowerCase();
    const isClaimed = claimedLower.has(key);
    const demo = demonstratedMap.get(key);
    const isProven = Boolean(demo?.proven);

    if (isClaimed || demo) coveredCount++;
    if (isProven) provenCount++;

    skillComparison.push({
      skill: reqSkill,
      claimed: isClaimed,
      demonstrated: Boolean(demo),
      demonstratedScore: demo?.averageScore ?? null,
      proven: isProven,
      status: isProven ? 'proven' : isClaimed ? 'claimed_unverified' : 'gap',
    });
  }

  const requiredSkillCoverage =
    targetList.length > 0 ? Math.round((coveredCount / targetList.length) * 100) : 0;

  const allAvgScores = demonstratedSkills.map((d) => d.averageScore);
  const demonstratedSkillPerformance =
    allAvgScores.length > 0
      ? Math.round(allAvgScores.reduce((a, b) => a + b, 0) / allAvgScores.length)
      : 0;

  const assessmentConsistency =
    targetList.length > 0 ? Math.round((provenCount / targetList.length) * 100) : 0;

  const overallScore = Math.round(
    requiredSkillCoverage * weights.requiredSkillCoverage +
      demonstratedSkillPerformance * weights.demonstratedSkillPerformance +
      assessmentConsistency * weights.assessmentConsistency
  );

  const completedAssessmentsCount = assessments.filter(
    (a) => !a.status || a.status === 'completed'
  ).length;
  const isLowConfidence = completedAssessmentsCount < 2 || totalEvaluatedQuestions < 4;

  const strongestSkills = [...demonstratedSkills]
    .filter((d) => d.averageScore >= 70)
    .sort((a, b) => b.averageScore - a.averageScore)
    .slice(0, 5);

  const weakestSkills = skillComparison
    .filter((item) => item.status !== 'proven')
    .sort((a, b) => (a.demonstratedScore ?? -1) - (b.demonstratedScore ?? -1));

  const roadmap = weakestSkills.slice(0, 5).map((gap, idx) => ({
    skill: gap.skill,
    priority: idx < 2 ? 'high' : 'medium',
    estimatedMinutes: gap.claimed ? 45 : 75,
    reason: gap.claimed
      ? `${gap.skill} is listed on your resume/profile but not yet validated by a passing assessment.`
      : `${gap.skill} is required for this role and missing from your verified profile.`,
    recommendedAction: gap.claimed
      ? `Complete a targeted ${gap.skill} skill assessment to prove mastery.`
      : `Study ${gap.skill} fundamentals, practice 3 questions, and complete a diagnostic quiz.`,
  }));

  return {
    overallScore,
    isLowConfidence,
    confidenceNote: isLowConfidence
      ? 'Low confidence: complete at least 2 skill assessments (4+ questions) to verify your claimed skills.'
      : 'High confidence: score reflects multiple completed assessments.',
    formula: {
      weights,
      components: {
        requiredSkillCoverage,
        demonstratedSkillPerformance,
        assessmentConsistency,
      },
    },
    claimedSkills: normalizedClaimed,
    demonstratedSkills,
    skillComparison,
    strongestSkills,
    weakestSkills,
    skillGaps: weakestSkills.filter((w) => w.status === 'gap').map((w) => w.skill),
    unverifiedClaimedSkills: weakestSkills
      .filter((w) => w.status === 'claimed_unverified')
      .map((w) => w.skill),
    roadmap,
    stats: {
      completedAssessmentsCount,
      totalEvaluatedQuestions,
    },
  };
}

export async function getStudentReadiness({ userId, collegeId, companyId, targetRole }) {
  const [user, latestResume, assessments, company] = await Promise.all([
    User.findById(userId).select('skills targetRoles readinessScore').lean(),
    ResumeReport.findOne({ collegeId, userId }).sort({ createdAt: -1 }).lean(),
    SkillAssessment.find({ collegeId, userId }).sort({ createdAt: -1 }).lean(),
    companyId
      ? Company.findOne({
          _id: companyId,
          $or: [{ collegeId }, { isGlobalCatalog: true }],
        }).lean()
      : null,
  ]);

  const resumeSkills = (latestResume?.detectedSkills || []).map((s) => s.canonical);
  const claimedSkills = normalizeSkillList([...(user?.skills || []), ...resumeSkills]);

  let requiredSkills = company?.requiredSkills || [];
  if (requiredSkills.length === 0) {
    const resolvedRole = targetRole || user?.targetRoles?.[0] || 'Software Engineer';
    requiredSkills = resolvedRole.toLowerCase().includes('data')
      ? ['Python', 'SQL', 'Pandas', 'Statistics', 'Machine Learning']
      : ['JavaScript', 'React', 'Node.js', 'SQL', 'DBMS', 'Trees', 'Graphs'];
  }

  const evaluation = computeReadinessEvaluation({
    requiredSkills,
    claimedSkills,
    assessments,
  });

  return {
    company: company
      ? { id: company._id.toString(), name: company.name, isSample: Boolean(company.isSample) }
      : null,
    targetRole: targetRole || company?.rolesOffered?.[0] || user?.targetRoles?.[0] || 'Software Engineer',
    requiredSkills,
    ...evaluation,
  };
}

const genQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        prompt: z.string().min(5),
        type: z.enum(['mcq', 'short', 'scenario', 'coding']).default('mcq'),
        topic: z.string().min(1),
        skill: z.string().min(1),
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
        options: z.array(z.string()).default([]),
        correctAnswer: z.string().min(1),
        rubric: z.string().min(1),
        explanation: z.string().min(1),
      })
    )
    .min(1),
});

export async function createSkillAssessment({
  userId,
  collegeId,
  companyId,
  targetRole = 'Software Engineer',
  skills = [],
  count = 5,
}) {
  const company = companyId
    ? await Company.findOne({
        _id: companyId,
        $or: [{ collegeId }, { isGlobalCatalog: true }],
      }).lean()
    : null;
  const focusSkills = normalizeSkillList(
    skills.length ? skills : company?.requiredSkills || ['JavaScript', 'React', 'SQL', 'Trees', 'DBMS']
  ).slice(0, 6);

  const normalizedSet = new Set(focusSkills.map((s) => s.toLowerCase()));
  const curatedMatches = CURATED_SKILL_QUESTIONS.filter((q) =>
    normalizedSet.has(q.skill.toLowerCase())
  );
  const selectedCurated = (curatedMatches.length ? curatedMatches : CURATED_SKILL_QUESTIONS)
    .slice(0, Math.min(count, 3))
    .map((q) => ({ ...q, isAiGenerated: false, maxPoints: 10 }));

  const remaining = Math.max(0, count - selectedCurated.length);
  let aiQuestions = [];
  let aiMode = 'fallback';

  if (remaining > 0) {
    const res = await generateStructuredJson({
      serviceName: 'readiness_assessment_generation',
      systemPrompt: PROMPT_TEMPLATES.assessmentQuestions.system,
      userPrompt: PROMPT_TEMPLATES.assessmentQuestions.user({
        companyName: company?.name || '',
        targetRole,
        skills: focusSkills,
        count: remaining,
      }),
      schema: genQuestionsSchema,
      userId,
      collegeId,
      fallbackFn: () => ({
        questions: CURATED_SKILL_QUESTIONS.filter(
          (q) => !selectedCurated.some((s) => s.prompt === q.prompt)
        ).slice(0, remaining),
      }),
    });
    aiMode = res.aiMode;
    aiQuestions = (res.data.questions || []).slice(0, remaining).map((q) => ({
      ...q,
      skill: normalizeSkillName(q.skill) || q.skill,
      isAiGenerated: res.aiMode === 'gemini',
      maxPoints: 10,
    }));
  }

  const questions = [...selectedCurated, ...aiQuestions];
  const assessment = await SkillAssessment.create({
    collegeId,
    userId,
    companyId: company?._id,
    companyName: company?.name || '',
    targetRole,
    topic: focusSkills.slice(0, 3).join(', '),
    category: 'readiness',
    status: 'in_progress',
    questions,
    score: 0,
    maxScore: questions.length * 10,
    accuracyPercent: 0,
    aiMode,
  });

  return assessment;
}

export function evaluateAssessmentAnswer(question, userAnswer) {
  const answer = String(userAnswer || '').trim();
  const maxPoints = question.maxPoints || 10;
  if (!answer) {
    return { scoreEarned: 0, feedback: 'No answer submitted.' };
  }

  if (question.type === 'mcq') {
    const isCorrect = answer.toLowerCase() === String(question.correctAnswer || '').trim().toLowerCase();
    return {
      scoreEarned: isCorrect ? maxPoints : 0,
      feedback: isCorrect
        ? `Correct! ${question.explanation}`
        : `Incorrect. Expected "${question.correctAnswer}". ${question.explanation}`,
    };
  }

  // Deterministic rubric keyword coverage for short / scenario / coding answers
  const rubricTerms = String(question.rubric || question.correctAnswer || '')
    .toLowerCase()
    .split(/[,;\s]+/)
    .filter((w) => w.length >= 4);
  const uniqueTerms = Array.from(new Set(rubricTerms));
  const lowerAns = answer.toLowerCase();
  const matched = uniqueTerms.filter((term) => lowerAns.includes(term));

  const coverage = uniqueTerms.length > 0 ? matched.length / Math.min(uniqueTerms.length, 4) : 0.5;
  const lengthFactor = answer.length >= 45 ? 1 : 0.7;
  const scoreEarned = Math.min(maxPoints, Math.round(maxPoints * Math.min(1, coverage) * lengthFactor));

  return {
    scoreEarned,
    feedback: `${scoreEarned}/${maxPoints} pts — ${question.explanation || 'Evaluated against rubric keywords.'}`,
  };
}

export async function submitSkillAssessment({
  assessmentId,
  userId,
  collegeId,
  answers = [],
  timeTakenSeconds = 0,
}) {
  const assessment = await SkillAssessment.findOne({ _id: assessmentId, collegeId, userId });
  if (!assessment) return null;

  const answerMap = new Map(answers.map((a) => [String(a.questionId), a.answer]));
  let totalScore = 0;
  let totalMax = 0;

  for (const q of assessment.questions) {
    const submitted = answerMap.get(q._id.toString()) ?? '';
    const evalRes = evaluateAssessmentAnswer(q, submitted);
    q.userAnswer = submitted;
    q.scoreEarned = evalRes.scoreEarned;
    q.feedback = evalRes.feedback;
    totalScore += evalRes.scoreEarned;
    totalMax += q.maxPoints || 10;
  }

  assessment.score = totalScore;
  assessment.maxScore = totalMax || 100;
  assessment.accuracyPercent = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;
  assessment.timeTakenSeconds = timeTakenSeconds;
  assessment.status = 'completed';
  assessment.completedAt = new Date();

  const weakQ = assessment.questions.filter((q) => q.scoreEarned < (q.maxPoints || 10) * 0.6);
  assessment.recommendations = weakQ.length
    ? Array.from(new Set(weakQ.map((q) => `Review ${q.skill}: ${q.topic}`)))
    : ['Great performance! Move on to harder scenario or company-specific mock interviews.'];

  await assessment.save();

  // Refresh user's overall readiness score
  const readiness = await getStudentReadiness({
    userId,
    collegeId,
    companyId: assessment.companyId,
    targetRole: assessment.targetRole,
  });
  await User.updateOne({ _id: userId }, { $set: { readinessScore: readiness.overallScore } });

  return { assessment, readiness };
}

export async function syncRoadmapTasksToPlanner({ userId, collegeId, roadmap = [] }) {
  const created = [];
  for (let i = 0; i < roadmap.length; i++) {
    const item = roadmap[i];
    const title = `[Readiness] Practice ${item.skill}: ${item.recommendedAction.slice(0, 90)}`;
    const existing = await Task.findOne({ collegeId, userId, title, status: { $ne: 'done' } });
    if (existing) continue;

    const task = await Task.create({
      collegeId,
      userId,
      title,
      description: item.reason,
      category: 'dsa',
      priority: item.priority === 'high' ? 'high' : 'medium',
      estimatedMinutes: item.estimatedMinutes || 45,
      dueDate: new Date(Date.now() + (i + 1) * 86400000),
      source: 'Placement Readiness Engine',
    });
    created.push(task);
  }
  return created;
}
