import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { CollegeAssessment, CollegeAssessmentAttempt } from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';

const router = express.Router();
router.use(requireAuth);

const submitAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        answer: z.string().trim().max(2000).optional().default(''),
      })
    )
    .min(1),
  timeTakenSeconds: z.coerce.number().int().min(0).max(14400).optional().default(0),
});

function isUserEligibleForAssessment(assessment, user) {
  if (['superadmin'].includes(user.role)) return true;
  if (assessment.scope === 'global') return true;

  const userCollegeId = (user.collegeId?._id || user.collegeId)?.toString();
  const assessmentCollegeId = (assessment.collegeId?._id || assessment.collegeId)?.toString();

  if (!userCollegeId || !assessmentCollegeId || userCollegeId !== assessmentCollegeId) {
    return false;
  }

  if (user.role === 'admin') return true;

  if (Array.isArray(assessment.eligibleStudentIds) && assessment.eligibleStudentIds.length > 0) {
    const uid = user._id.toString();
    if (!assessment.eligibleStudentIds.some((id) => id.toString() === uid)) {
      return false;
    }
  }

  if (Array.isArray(assessment.allowedDepartments) && assessment.allowedDepartments.length > 0) {
    const dept = (user.department || '').trim().toLowerCase();
    const allowed = assessment.allowedDepartments.map((d) => d.trim().toLowerCase());
    if (!dept || !allowed.includes(dept)) {
      return false;
    }
  }

  if (
    Array.isArray(assessment.allowedGraduationYears) &&
    assessment.allowedGraduationYears.length > 0
  ) {
    if (!user.graduationYear || !assessment.allowedGraduationYears.includes(Number(user.graduationYear))) {
      return false;
    }
  }

  return true;
}

// List assessments visible to current student / alumni / admin with strict college/dept/batch isolation
router.get('/', async (req, res, next) => {
  try {
    const { category = 'all', scope = 'all', search } = req.query;

    const filter = { isPublished: true };
    if (req.user.role === 'superadmin') {
      if (scope !== 'all') filter.scope = scope;
    } else if (req.user.role === 'incoming_student' || !req.collegeId) {
      if (scope === 'college') {
        return res.json({ success: true, data: { items: [], myAttempts: [] } });
      }
      filter.scope = 'global';
    } else {
      const scopeConds = [{ scope: 'global' }, { scope: 'college', collegeId: req.collegeId }];
      if (scope === 'college') {
        filter.scope = 'college';
        filter.collegeId = req.collegeId;
      } else if (scope === 'global') {
        filter.scope = 'global';
      } else {
        filter.$or = scopeConds;
      }
    }

    if (category && category !== 'all') {
      filter.category = category;
    }
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      const cond = [{ title: rx }, { description: rx }];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: cond }];
        delete filter.$or;
      } else {
        filter.$or = cond;
      }
    }

    const [assessments, attempts] = await Promise.all([
      CollegeAssessment.find(filter)
        .populate('collegeId', 'name code')
        .sort({ scheduledAt: 1, createdAt: -1 })
        .lean(),
      CollegeAssessmentAttempt.find({ studentId: req.user._id })
        .sort({ submittedAt: -1 })
        .lean(),
    ]);

    const eligibleAssessments = assessments.filter((a) => isUserEligibleForAssessment(a, req.user));
    const latestAttemptMap = new Map();
    for (const att of attempts) {
      const aid = att.assessmentId.toString();
      if (!latestAttemptMap.has(aid)) latestAttemptMap.set(aid, att);
    }

    res.json({
      success: true,
      data: {
        items: eligibleAssessments.map((a) => {
          const aid = a._id.toString();
          const attempt = latestAttemptMap.get(aid);
          return {
            id: aid,
            title: a.title,
            description: a.description,
            category: a.category,
            scope: a.scope,
            college: a.collegeId
              ? { id: a.collegeId._id.toString(), name: a.collegeId.name, code: a.collegeId.code }
              : null,
            allowedDepartments: a.allowedDepartments || [],
            allowedGraduationYears: a.allowedGraduationYears || [],
            scheduledAt: a.scheduledAt,
            dueAt: a.dueAt,
            durationMinutes: a.durationMinutes,
            questionCount: a.questions?.length || 0,
            totalMarks: (a.questions || []).reduce((acc, q) => acc + (q.marks || 10), 0),
            attemptsCount: a.attemptsCount || 0,
            myLatestAttempt: attempt
              ? {
                  id: attempt._id.toString(),
                  score: attempt.score,
                  maxScore: attempt.maxScore,
                  percentage: attempt.percentage,
                  submittedAt: attempt.submittedAt,
                }
              : null,
          };
        }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/my/attempts', async (req, res, next) => {
  try {
    const attempts = await CollegeAssessmentAttempt.find({ studentId: req.user._id })
      .populate('assessmentId', 'title category scope durationMinutes')
      .sort({ submittedAt: -1 })
      .limit(30)
      .lean();

    res.json({
      success: true,
      data: attempts.map((a) => ({
        id: a._id.toString(),
        assessmentId: a.assessmentId?._id?.toString(),
        assessmentTitle: a.assessmentId?.title || 'Assessment',
        category: a.assessmentId?.category || 'technical',
        scope: a.assessmentId?.scope || 'college',
        score: a.score,
        maxScore: a.maxScore,
        percentage: a.percentage,
        timeTakenSeconds: a.timeTakenSeconds,
        topicBreakdown: a.topicBreakdown || [],
        submittedAt: a.submittedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw Errors.badRequest('Invalid assessment id.');
    }
    const assessment = await CollegeAssessment.findOne({ _id: req.params.id, isPublished: true })
      .populate('collegeId', 'name code')
      .lean();
    if (!assessment) throw Errors.notFound('Assessment not found.');

    if (!isUserEligibleForAssessment(assessment, req.user)) {
      throw Errors.forbidden(
        'You are not eligible for this college-specific assessment (restricted by college, department, or batch).'
      );
    }

    const isAdminViewer = ['admin', 'superadmin'].includes(req.user.role);

    res.json({
      success: true,
      data: {
        id: assessment._id.toString(),
        title: assessment.title,
        description: assessment.description,
        category: assessment.category,
        scope: assessment.scope,
        college: assessment.collegeId
          ? { id: assessment.collegeId._id.toString(), name: assessment.collegeId.name }
          : null,
        durationMinutes: assessment.durationMinutes,
        scheduledAt: assessment.scheduledAt,
        dueAt: assessment.dueAt,
        questions: (assessment.questions || []).map((q) => ({
          id: q._id.toString(),
          prompt: q.prompt,
          type: q.type,
          options: q.options || [],
          topic: q.topic,
          difficulty: q.difficulty,
          marks: q.marks || 10,
          ...(isAdminViewer ? { correctAnswer: q.correctAnswer, explanation: q.explanation } : {}),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/submit',
  requireRole('student', 'alumni', 'admin', 'superadmin'),
  validate({ body: submitAttemptSchema }),
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        throw Errors.badRequest('Invalid assessment id.');
      }
      const assessment = await CollegeAssessment.findOne({ _id: req.params.id, isPublished: true });
      if (!assessment) throw Errors.notFound('Assessment not found.');

      if (!isUserEligibleForAssessment(assessment, req.user)) {
        throw Errors.forbidden(
          'You are not eligible to submit this college-specific assessment.'
        );
      }

      const answerMap = new Map(
        req.body.answers.map((a) => [a.questionId, String(a.answer || '').trim()])
      );

      let totalScore = 0;
      let maxScore = 0;
      const topicTotals = new Map();
      const gradedAnswers = [];
      const detailedReview = [];

      for (const q of assessment.questions || []) {
        const qid = q._id.toString();
        const submitted = answerMap.get(qid) || '';
        const marks = q.marks || 10;
        maxScore += marks;

        const expectedNormalized = String(q.correctAnswer || '').trim().toLowerCase();
        const submittedNormalized = submitted.toLowerCase();
        const isCorrect =
          Boolean(submittedNormalized) &&
          (q.type === 'mcq'
            ? submittedNormalized === expectedNormalized
            : submittedNormalized === expectedNormalized ||
              submittedNormalized.includes(expectedNormalized));

        const earned = isCorrect ? marks : 0;
        totalScore += earned;

        const topic = q.topic || 'General';
        const prevTopic = topicTotals.get(topic) || { topic, earned: 0, total: 0 };
        prevTopic.earned += earned;
        prevTopic.total += marks;
        topicTotals.set(topic, prevTopic);

        gradedAnswers.push({
          questionId: q._id,
          answer: submitted,
          isCorrect,
          marksEarned: earned,
          maxMarks: marks,
        });

        detailedReview.push({
          questionId: qid,
          prompt: q.prompt,
          topic,
          submittedAnswer: submitted,
          correctAnswer: q.correctAnswer,
          isCorrect,
          marksEarned: earned,
          maxMarks: marks,
          explanation: q.explanation || '',
        });
      }

      const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

      const attempt = await CollegeAssessmentAttempt.create({
        assessmentId: assessment._id,
        collegeId: assessment.collegeId || req.collegeId || null,
        studentId: req.user._id,
        answers: gradedAnswers,
        score: totalScore,
        maxScore: Math.max(1, maxScore),
        percentage,
        timeTakenSeconds: req.body.timeTakenSeconds,
        topicBreakdown: Array.from(topicTotals.values()),
        submittedAt: new Date(),
      });

      assessment.attemptsCount = (assessment.attemptsCount || 0) + 1;
      await assessment.save();

      res.status(201).json({
        success: true,
        data: {
          attemptId: attempt._id.toString(),
          score: totalScore,
          maxScore: Math.max(1, maxScore),
          percentage,
          topicBreakdown: Array.from(topicTotals.values()),
          detailedReview,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
