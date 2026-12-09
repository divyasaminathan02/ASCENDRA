import express from 'express';
import { z } from 'zod';
import { requireAuth, requireRole, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { resumeUpload } from '../middleware/upload.js';
import {
  AIUsageLog,
  EnglishTestResult,
  KnowledgeDocument,
  MockInterview,
  Question,
  ResumeReport,
  SkillAssessment,
  User,
} from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { recordAudit } from '../utils/audit.js';
import { getTaxonomyCatalog } from '../services/ai/skillTaxonomy.service.js';
import {
  analyzeResumeUpload,
  compareResumeReports,
  formatResumeReportText,
} from '../services/ai/resumeIntelligence.service.js';
import {
  createSkillAssessment,
  getStudentReadiness,
  submitSkillAssessment,
  syncRoadmapTasksToPlanner,
} from '../services/ai/readinessEngine.service.js';
import {
  endMockInterviewSession,
  startMockInterviewSession,
  submitMockInterviewAnswer,
} from '../services/ai/interviewEngine.service.js';
import {
  ENGLISH_TEST_TEMPLATE,
  evaluateEnglishTest,
} from '../services/ai/englishAssessment.service.js';
import {
  addCuratedKnowledgeDoc,
  queryRagAssistant,
  reindexCollegeKnowledgeBase,
} from '../services/ai/rag.service.js';
import { computeDsaSummary } from '../services/planner.service.js';

const router = express.Router();
router.use(requireAuth, scopeCollege);

// ==================== 1. RESUME ANALYZER ====================

router.get('/resumes', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const filter = { ...req.collegeFilter, userId: req.user._id };
    const [items, total] = await Promise.all([
      ResumeReport.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      ResumeReport.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map((r) => ({ ...r, id: r._id.toString() })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/resumes/compare', async (req, res, next) => {
  try {
    const { leftId, rightId } = req.query;
    if (!leftId || !rightId) {
      throw Errors.badRequest('Please select two resume report IDs to compare.');
    }
    const [left, right] = await Promise.all([
      ResumeReport.findOne({ _id: leftId, ...req.collegeFilter, userId: req.user._id }).lean(),
      ResumeReport.findOne({ _id: rightId, ...req.collegeFilter, userId: req.user._id }).lean(),
    ]);
    if (!left || !right) {
      throw Errors.notFound('One or both resume reports were not found for your account.');
    }

    const older = new Date(left.createdAt) <= new Date(right.createdAt) ? left : right;
    const newer = older === left ? right : left;
    res.json({ success: true, data: compareResumeReports(older, newer) });
  } catch (err) {
    next(err);
  }
});

router.get('/resumes/:id', async (req, res, next) => {
  try {
    const report = await ResumeReport.findOne({
      _id: req.params.id,
      ...req.collegeFilter,
      userId: req.user._id,
    }).lean();
    if (!report) throw Errors.notFound('Resume report not found.');
    res.json({ success: true, data: { ...report, id: report._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.get('/resumes/:id/download', async (req, res, next) => {
  try {
    const report = await ResumeReport.findOne({
      _id: req.params.id,
      ...req.collegeFilter,
      userId: req.user._id,
    }).lean();
    if (!report) throw Errors.notFound('Resume report not found.');
    const text = formatResumeReportText(report);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ascendra-resume-report-${report._id}.txt"`
    );
    res.send(text);
  } catch (err) {
    next(err);
  }
});

router.post('/resumes/analyze', resumeUpload.single('resume'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw Errors.badRequest('Please upload a PDF resume file.');
    }
    const targetRole = String(req.body?.targetRole || req.user.targetRoles?.[0] || 'Software Engineer').trim();
    const jobDescription = String(req.body?.jobDescription || '').trim();

    const report = await analyzeResumeUpload({
      file: req.file,
      targetRole,
      jobDescription,
      userId: req.user._id,
      collegeId: req.collegeId,
    });

    res.status(201).json({
      success: true,
      data: { ...report.toObject(), id: report._id.toString() },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/resumes/:id', async (req, res, next) => {
  try {
    const deleted = await ResumeReport.findOneAndDelete({
      _id: req.params.id,
      ...req.collegeFilter,
      userId: req.user._id,
    });
    if (!deleted) throw Errors.notFound('Resume report not found.');
    res.json({ success: true, data: { deleted: true, id: req.params.id } });
  } catch (err) {
    next(err);
  }
});

// ==================== 2. SKILL TAXONOMY & READINESS ENGINE ====================

router.get('/readiness/taxonomy', (_req, res) => {
  res.json({ success: true, data: getTaxonomyCatalog() });
});

router.get('/readiness/evaluate', async (req, res, next) => {
  try {
    const result = await getStudentReadiness({
      userId: req.user._id,
      collegeId: req.collegeId,
      companyId: req.query.companyId || undefined,
      targetRole: req.query.targetRole || undefined,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/readiness/assessments', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const filter = { ...req.collegeFilter, userId: req.user._id };
    const [items, total] = await Promise.all([
      SkillAssessment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      SkillAssessment.countDocuments(filter),
    ]);
    res.json({
      success: true,
      data: {
        items: items.map((a) => ({ ...a, id: a._id.toString() })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

const genAssessmentSchema = z.object({
  companyId: z.string().trim().optional(),
  targetRole: z.string().trim().max(120).default('Software Engineer'),
  skills: z.array(z.string().trim()).max(10).optional().default([]),
  count: z.coerce.number().int().min(2).max(10).default(5),
});

router.post(
  '/readiness/assessments/generate',
  validate({ body: genAssessmentSchema }),
  async (req, res, next) => {
    try {
      const assessment = await createSkillAssessment({
        userId: req.user._id,
        collegeId: req.collegeId,
        ...req.body,
      });

      // Omit correct answers while assessment is in_progress
      const sanitized = assessment.toObject();
      sanitized.id = sanitized._id.toString();
      sanitized.questions = sanitized.questions.map((q) => ({
        _id: q._id,
        prompt: q.prompt,
        type: q.type,
        topic: q.topic,
        skill: q.skill,
        difficulty: q.difficulty,
        options: q.options,
        isAiGenerated: q.isAiGenerated,
        maxPoints: q.maxPoints,
      }));

      res.status(201).json({ success: true, data: sanitized });
    } catch (err) {
      next(err);
    }
  }
);

const submitAssessmentSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().trim().min(1),
      answer: z.string().default(''),
    })
  ),
  timeTakenSeconds: z.coerce.number().int().min(0).default(0),
});

router.post(
  '/readiness/assessments/:id/submit',
  validate({ body: submitAssessmentSchema }),
  async (req, res, next) => {
    try {
      const result = await submitSkillAssessment({
        assessmentId: req.params.id,
        userId: req.user._id,
        collegeId: req.collegeId,
        answers: req.body.answers,
        timeTakenSeconds: req.body.timeTakenSeconds,
      });
      if (!result) throw Errors.notFound('Assessment not found.');
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/readiness/roadmap/sync-tasks', async (req, res, next) => {
  try {
    const readiness = await getStudentReadiness({
      userId: req.user._id,
      collegeId: req.collegeId,
      companyId: req.body?.companyId || undefined,
      targetRole: req.body?.targetRole || undefined,
    });
    const created = await syncRoadmapTasksToPlanner({
      userId: req.user._id,
      collegeId: req.collegeId,
      roadmap: readiness.roadmap,
    });
    res.status(201).json({
      success: true,
      data: { syncedCount: created.length, tasks: created },
    });
  } catch (err) {
    next(err);
  }
});

// ==================== 3. AI MOCK INTERVIEWS ====================

router.get('/interviews', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const filter = { ...req.collegeFilter, userId: req.user._id };
    const [items, total] = await Promise.all([
      MockInterview.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      MockInterview.countDocuments(filter),
    ]);
    res.json({
      success: true,
      data: {
        items: items.map((m) => ({ ...m, id: m._id.toString() })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/interviews/:id', async (req, res, next) => {
  try {
    const item = await MockInterview.findOne({
      _id: req.params.id,
      ...req.collegeFilter,
      userId: req.user._id,
    }).lean();
    if (!item) throw Errors.notFound('Mock interview session not found.');
    res.json({ success: true, data: { ...item, id: item._id.toString() } });
  } catch (err) {
    next(err);
  }
});

const startInterviewSchema = z.object({
  companyId: z.string().trim().optional(),
  companyName: z.string().trim().max(140).default('General Practice'),
  targetRole: z.string().trim().min(2).max(120).default('Software Engineer'),
  category: z
    .enum(['technical', 'hr', 'behavioral', 'project', 'problem_solving', 'system_design'])
    .default('technical'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  questionCount: z.coerce.number().int().min(1).max(10).default(4),
  durationMinutes: z.coerce.number().int().min(5).max(60).default(20),
});

router.post('/interviews/start', validate({ body: startInterviewSchema }), async (req, res, next) => {
  try {
    const session = await startMockInterviewSession({
      userId: req.user._id,
      collegeId: req.collegeId,
      ...req.body,
    });
    res.status(201).json({
      success: true,
      data: { ...session.toObject(), id: session._id.toString() },
    });
  } catch (err) {
    next(err);
  }
});

const answerInterviewSchema = z.object({
  answer: z.string().trim().min(2, 'Please provide an answer before submitting').max(6000),
});

router.post(
  '/interviews/:id/answer',
  validate({ body: answerInterviewSchema }),
  async (req, res, next) => {
    try {
      const session = await submitMockInterviewAnswer({
        interviewId: req.params.id,
        userId: req.user._id,
        collegeId: req.collegeId,
        answer: req.body.answer,
      });
      if (!session) throw Errors.notFound('Mock interview session not found.');
      res.json({
        success: true,
        data: { ...session.toObject(), id: session._id.toString() },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/interviews/:id/end', async (req, res, next) => {
  try {
    const session = await endMockInterviewSession({
      interviewId: req.params.id,
      userId: req.user._id,
      collegeId: req.collegeId,
    });
    if (!session) throw Errors.notFound('Mock interview session not found.');
    res.json({
      success: true,
      data: { ...session.toObject(), id: session._id.toString() },
    });
  } catch (err) {
    next(err);
  }
});

// ==================== 4. ENGLISH COMMUNICATION ====================

router.get('/english/test-template', (_req, res) => {
  const sanitized = {
    notice: ENGLISH_TEST_TEMPLATE.notice,
    grammar: ENGLISH_TEST_TEMPLATE.grammar.map(({ id, prompt, options }) => ({ id, prompt, options })),
    vocabulary: ENGLISH_TEST_TEMPLATE.vocabulary.map(({ id, prompt, options }) => ({
      id,
      prompt,
      options,
    })),
    reading: {
      passage: ENGLISH_TEST_TEMPLATE.reading.passage,
      questions: ENGLISH_TEST_TEMPLATE.reading.questions.map(({ id, prompt, options }) => ({
        id,
        prompt,
        options,
      })),
    },
    writingPrompt: ENGLISH_TEST_TEMPLATE.writingPrompt,
    speakingPrompt: ENGLISH_TEST_TEMPLATE.speakingPrompt,
  };
  res.json({ success: true, data: sanitized });
});

const submitEnglishSchema = z.object({
  grammarAnswers: z.record(z.string()).default({}),
  vocabularyAnswers: z.record(z.string()).default({}),
  readingAnswers: z.record(z.string()).default({}),
  writingResponse: z.string().trim().max(4000).default(''),
  speakingTranscript: z.string().trim().max(4000).default(''),
  speakingDurationSeconds: z.coerce.number().min(1).max(600).default(45),
  pauseCount: z.coerce.number().int().min(0).default(0),
  inputMode: z.enum(['speech', 'typed']).default('typed'),
});

router.post('/english/submit', validate({ body: submitEnglishSchema }), async (req, res, next) => {
  try {
    const result = await evaluateEnglishTest({
      userId: req.user._id,
      collegeId: req.collegeId,
      ...req.body,
    });
    res.status(201).json({
      success: true,
      data: { ...result.toObject(), id: result._id.toString() },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/english/history', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const filter = { ...req.collegeFilter, userId: req.user._id };
    const [items, total] = await Promise.all([
      EnglishTestResult.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      EnglishTestResult.countDocuments(filter),
    ]);
    res.json({
      success: true,
      data: {
        items: items.map((e) => ({ ...e, id: e._id.toString() })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ==================== 5. RAG & KNOWLEDGE BASE ====================

const ragQuerySchema = z.object({
  query: z.string().trim().min(2, 'Enter a question or topic').max(1000),
  companyName: z.string().trim().max(140).optional().default(''),
  targetRole: z.string().trim().max(120).optional().default(''),
  roundType: z.string().trim().max(40).optional().default(''),
  topic: z.string().trim().max(80).optional().default(''),
  difficulty: z.string().trim().max(20).optional().default(''),
});

router.post('/rag/query', validate({ body: ragQuerySchema }), async (req, res, next) => {
  try {
    const answer = await queryRagAssistant({
      collegeId: req.collegeId,
      userId: req.user._id,
      ...req.body,
    });
    res.json({ success: true, data: answer });
  } catch (err) {
    next(err);
  }
});

router.get('/rag/kb', requireRole('admin', 'superadmin'), async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12, 50);
    const filter = { ...req.collegeFilter };
    if (req.query.sourceType && req.query.sourceType !== 'all') {
      filter.sourceType = req.query.sourceType;
    }
    if (req.query.search) {
      const safeSearch = escapeRegex(req.query.search);
      filter.$or = [
        { sourceTitle: { $regex: safeSearch, $options: 'i' } },
        { companyName: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      KnowledgeDocument.find(filter)
        .select('-embedding')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      KnowledgeDocument.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map((d) => ({ ...d, id: d._id.toString() })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/rag/kb/reindex', requireRole('admin', 'superadmin'), async (req, res, next) => {
  try {
    const stats = await reindexCollegeKnowledgeBase({
      collegeId: req.collegeId,
      userId: req.user._id,
    });
    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'KB_REINDEXED',
      resourceType: 'KnowledgeDocument',
      metadata: stats,
      req,
    });
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
});

const addKbDocSchema = z.object({
  title: z.string().trim().min(3).max(200),
  companyName: z.string().trim().max(140).optional().default(''),
  role: z.string().trim().max(120).optional().default(''),
  topic: z.string().trim().max(80).optional().default(''),
  difficulty: z.string().trim().max(20).optional().default(''),
  content: z.string().trim().min(20).max(8000),
});

router.post(
  '/rag/kb',
  requireRole('admin', 'superadmin'),
  validate({ body: addKbDocSchema }),
  async (req, res, next) => {
    try {
      const docs = await addCuratedKnowledgeDoc({
        collegeId: req.collegeId,
        userId: req.user._id,
        ...req.body,
      });
      await recordAudit({
        collegeId: req.collegeId,
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'KB_DOCUMENT_ADDED',
        resourceType: 'KnowledgeDocument',
        metadata: { title: req.body.title, chunks: docs.length },
        req,
      });
      res.status(201).json({ success: true, data: { chunksCreated: docs.length, items: docs } });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/rag/kb/:id', requireRole('admin', 'superadmin'), async (req, res, next) => {
  try {
    const deleted = await KnowledgeDocument.findOneAndDelete({
      _id: req.params.id,
      ...req.collegeFilter,
    });
    if (!deleted) throw Errors.notFound('Knowledge document not found.');
    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'KB_DOCUMENT_DELETED',
      resourceType: 'KnowledgeDocument',
      resourceId: req.params.id,
      req,
    });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// ==================== 6. AI PERFORMANCE ANALYTICS ====================

router.get('/analytics/overview', async (req, res, next) => {
  try {
    const [resumes, assessments, interviews, englishTests, dsaQuestions, userDoc, readiness] =
      await Promise.all([
        ResumeReport.find({ ...req.collegeFilter, userId: req.user._id })
          .sort({ createdAt: 1 })
          .lean(),
        SkillAssessment.find({ ...req.collegeFilter, userId: req.user._id, status: 'completed' })
          .sort({ createdAt: 1 })
          .lean(),
        MockInterview.find({ ...req.collegeFilter, userId: req.user._id, status: 'completed' })
          .sort({ createdAt: 1 })
          .lean(),
        EnglishTestResult.find({ ...req.collegeFilter, userId: req.user._id })
          .sort({ createdAt: 1 })
          .lean(),
        Question.find({ ...req.collegeFilter, dsaTopic: { $ne: '' } }).lean(),
        User.findById(req.user._id).select('dsaProgress').lean(),
        getStudentReadiness({ userId: req.user._id, collegeId: req.collegeId }),
      ]);

    const dsaSummary = computeDsaSummary({
      questions: dsaQuestions,
      userProgress: userDoc?.dsaProgress || [],
      assessments,
    });

    const nextActions = [];
    if (resumes.length === 0) {
      nextActions.push('Upload your first PDF resume in the AI Resume Analyzer.');
    }
    if (readiness.isLowConfidence) {
      nextActions.push('Complete at least 2 skill assessments to increase readiness confidence.');
    }
    if (dsaSummary.weakTopics.length > 0) {
      nextActions.push(
        `Focus on weak DSA topics: ${dsaSummary.weakTopics
          .slice(0, 3)
          .map((t) => t.label)
          .join(', ')}.`
      );
    }
    if (interviews.length === 0) {
      nextActions.push('Complete a text mock interview to benchmark technical & communication clarity.');
    }
    if (englishTests.length === 0) {
      nextActions.push('Take a practice English communication check before HR rounds.');
    }

    res.json({
      success: true,
      data: {
        // Kept strictly separate—never merged into one misleading composite score
        readiness: {
          score: readiness.overallScore,
          isLowConfidence: readiness.isLowConfidence,
          confidenceNote: readiness.confidenceNote,
        },
        resumeTrend: resumes.map((r, idx) => ({
          label: `v${idx + 1}`,
          date: r.createdAt,
          atsScore: r.atsScore,
          overallScore: r.overallScore,
          isSample: Boolean(r.isSample),
        })),
        assessmentTrend: assessments.map((a, idx) => ({
          label: a.topic || `Test ${idx + 1}`,
          date: a.createdAt,
          accuracyPercent: a.accuracyPercent || Math.round((a.score / (a.maxScore || 100)) * 100),
          isSample: Boolean(a.isSample),
        })),
        interviewTrend: interviews.map((m, idx) => ({
          label: `${m.companyName?.replace('SAMPLE ', '') || 'Mock'} #${idx + 1}`,
          date: m.createdAt,
          overallScore: m.overallScore ?? 0,
          technicalScore: m.technicalScore ?? 0,
          communicationScore: m.communicationScore ?? 0,
          isSample: Boolean(m.isSample),
        })),
        englishTrend: englishTests.map((e, idx) => ({
          label: `Practice #${idx + 1}`,
          date: e.createdAt,
          overallScore: e.overallScore,
          cefrLevel: e.cefrLevel,
          isSample: Boolean(e.isSample),
        })),
        weakTopicsDistribution: dsaSummary.topics.map((t) => ({
          topic: t.label,
          completionPercent: t.completionPercent,
          isWeak: t.isWeak,
        })),
        recommendedNextActions: nextActions,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/analytics/usage', requireRole('admin', 'superadmin'), async (req, res, next) => {
  try {
    const logs = await AIUsageLog.find({ ...req.collegeFilter })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

export default router;
