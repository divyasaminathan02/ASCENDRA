import express from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth, requireEnrolledCollege, requireRole, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Company, InterviewExperience, Notification } from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { recordAudit } from '../utils/audit.js';
import { notifyCollegeAdmins, notifySuperAdmins } from '../utils/notifications.js';
import {
  applyModerationDecision,
  serializeExperience,
} from '../services/experiences.service.js';

const router = express.Router();

const createExperienceSchema = z.object({
  companyName: z.string().trim().min(2).max(140),
  companyId: z.string().trim().optional(),
  role: z.string().trim().min(2).max(120),
  year: z.coerce.number().int().min(2015).max(2035).default(2026),
  interviewYear: z.coerce.number().int().min(2015).max(2035).optional(),
  graduationYear: z.coerce.number().int().min(1990).max(2040).optional(),
  outcome: z.enum(['selected', 'rejected', 'waitlisted', 'ongoing']).default('selected'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  tips: z.string().trim().max(2500).optional().default(''),
  questionsAsked: z.array(z.string().trim().min(1)).max(25).optional().default([]),
  technicalQuestions: z.array(z.string().trim().min(1)).max(25).optional().default([]),
  codingProblems: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  aptitudeQuestions: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  hrQuestions: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  topicsCovered: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  supportingDocumentUrl: z.string().trim().max(400).optional().default(''),
  supportingDocumentName: z.string().trim().max(200).optional().default(''),
  isAnonymous: z.boolean().optional().default(false),
  roundsSummary: z
    .array(
      z.object({
        roundName: z.string().trim().min(1),
        roundType: z.string().trim().default('technical'),
        notes: z.string().trim().optional().default(''),
        questions: z.array(z.string().trim()).optional().default([]),
      })
    )
    .default([]),
});

const editExperienceSchema = createExperienceSchema.partial();

const commentSchema = z.object({
  text: z.string().trim().min(2, 'Comment cannot be empty').max(800),
});

const reportSchema = z.object({
  reason: z.string().trim().min(4, 'Please explain why you are reporting this post').max(400),
});

const moderateSchema = z.object({
  action: z.enum(['approve', 'reject', 'edit', 'request_correction']),
  reason: z.string().trim().max(500).optional().default(''),
  updates: editExperienceSchema.optional(),
});

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 8, 50);
    const {
      search,
      company,
      role,
      year,
      topic,
      collegeId,
      verifiedOnly,
      bookmarkedOnly,
      mine,
      scope,
    } = req.query;

    const isCrossCollege = !req.user || req.user.role === 'incoming_student' || scope === 'all';
    const filter = {};
    if (collegeId && collegeId !== 'all') {
      filter.collegeId = collegeId;
    } else if (!isCrossCollege && req.collegeId) {
      filter.collegeId = req.collegeId;
    }

    const isAdmin = req.user && ['admin', 'superadmin'].includes(req.user.role);

    if (mine === 'true' && req.user) {
      filter.authorId = req.user._id;
    } else if (!isAdmin || isCrossCollege) {
      filter.$or = req.user
        ? [{ verificationStatus: 'approved' }, { authorId: req.user._id }]
        : [{ verificationStatus: 'approved' }];
    }

    if (verifiedOnly === 'true') {
      filter.isVerifiedPost = true;
      filter.verificationStatus = 'approved';
    }
    if (bookmarkedOnly === 'true' && req.user) {
      filter.bookmarks = req.user._id;
    }
    if (company && company !== 'all') {
      filter.companyName = { $regex: escapeRegex(company), $options: 'i' };
    }
    if (role && role !== 'all') {
      filter.role = { $regex: escapeRegex(role), $options: 'i' };
    }
    if (year && year !== 'all') {
      filter.year = Number(year);
    }
    if (topic && topic !== 'all') {
      filter.topicsCovered = { $regex: escapeRegex(topic), $options: 'i' };
    }
    if (search) {
      const safeSearch = escapeRegex(search);
      const searchCond = [
        { companyName: { $regex: safeSearch, $options: 'i' } },
        { role: { $regex: safeSearch, $options: 'i' } },
        { questionsAsked: { $regex: safeSearch, $options: 'i' } },
        { technicalQuestions: { $regex: safeSearch, $options: 'i' } },
        { codingProblems: { $regex: safeSearch, $options: 'i' } },
        { topicsCovered: { $regex: safeSearch, $options: 'i' } },
        { tips: { $regex: safeSearch, $options: 'i' } },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const [items, total, facetsRaw] = await Promise.all([
      InterviewExperience.find(filter)
        .populate(
          'authorId',
          'name role department graduationYear currentCompany currentJobRole avatarUrl isSample'
        )
        .populate('collegeId', 'name code city')
        .sort({ isVerifiedPost: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      InterviewExperience.countDocuments(filter),
      InterviewExperience.find({ verificationStatus: 'approved' })
        .select('companyName role year topicsCovered')
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map((exp) => serializeExperience(exp, req.user)),
        pagination: buildPaginationMeta({ page, limit, total }),
        facets: {
          companies: Array.from(new Set(facetsRaw.map((f) => f.companyName))).sort(),
          roles: Array.from(new Set(facetsRaw.map((f) => f.role))).sort(),
          years: Array.from(new Set(facetsRaw.map((f) => f.year).filter(Boolean))).sort(
            (a, b) => b - a
          ),
          topics: Array.from(new Set(facetsRaw.flatMap((f) => f.topicsCovered || []))).sort(),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.use(requireAuth, scopeCollege);

router.get(
  '/moderation/queue',
  requireRole('admin', 'superadmin'),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query, 10, 50);
      const { status = 'pending' } = req.query;

      const filter = { ...req.collegeFilter };
      if (status === 'reported') {
        filter['reports.0'] = { $exists: true };
      } else if (status !== 'all') {
        filter.verificationStatus = status;
      }

      const [items, total] = await Promise.all([
        InterviewExperience.find(filter)
          .populate('authorId', 'name role department graduationYear isSample')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        InterviewExperience.countDocuments(filter),
      ]);

      res.json({
        success: true,
        data: {
          items: items.map((exp) => serializeExperience(exp, req.user)),
          pagination: buildPaginationMeta({ page, limit, total }),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/', requireEnrolledCollege, requireRole('student', 'alumni', 'admin', 'superadmin'), validate({ body: createExperienceSchema }), async (req, res, next) => {
  try {
    let companyId = req.body.companyId || undefined;
    if (!companyId) {
      const matchedCompany = await Company.findOne({
        $or: [{ ...req.collegeFilter }, { isGlobalCatalog: true }],
        name: { $regex: `^${escapeRegex(req.body.companyName)}$`, $options: 'i' },
      }).select('_id');
      companyId = matchedCompany?._id;
    }

    const isAdmin = ['admin', 'superadmin'].includes(req.user.role);
    const mergedQuestions = Array.from(
      new Set([
        ...(req.body.questionsAsked || []),
        ...(req.body.technicalQuestions || []),
        ...(req.body.codingProblems || []),
        ...(req.body.aptitudeQuestions || []),
        ...(req.body.hrQuestions || []),
      ])
    ).slice(0, 40);

    const exp = await InterviewExperience.create({
      collegeId: req.collegeId,
      authorId: req.user._id,
      authorCollegeName: req.user.collegeId?.name || '',
      graduationYear: req.body.graduationYear || req.user.graduationYear || undefined,
      companyId,
      companyName: req.body.companyName,
      role: req.body.role,
      year: req.body.year,
      interviewYear: req.body.interviewYear || req.body.year,
      outcome: req.body.outcome,
      difficulty: req.body.difficulty,
      roundsSummary: req.body.roundsSummary,
      questionsAsked: mergedQuestions,
      technicalQuestions: req.body.technicalQuestions,
      codingProblems: req.body.codingProblems,
      aptitudeQuestions: req.body.aptitudeQuestions,
      hrQuestions: req.body.hrQuestions,
      topicsCovered: req.body.topicsCovered,
      supportingDocumentUrl: req.body.supportingDocumentUrl,
      supportingDocumentName: req.body.supportingDocumentName,
      tips: req.body.tips,
      isAnonymous: req.body.isAnonymous,
      isVerifiedPost: false,
      contributionType: isAdmin ? 'official' : 'community',
      verificationStatus: isAdmin ? 'approved' : 'pending',
      verifiedBy: isAdmin ? req.user._id : undefined,
      source: req.user.role === 'alumni' ? 'Alumni Submission' : 'Student Submission',
      lastUpdated: new Date(),
    });

    const populated = await InterviewExperience.findById(exp._id).populate(
      'authorId',
      'name role department graduationYear isSample'
    );

    if (!isAdmin && req.collegeId) {
      await notifyCollegeAdmins(req.collegeId, {
        title: `New Interview Experience: ${req.body.companyName}`,
        message: `${req.user.name} submitted a ${req.body.role} story awaiting moderation review.`,
        type: 'moderation_result',
        link: '/admin/college?tab=moderation',
      });
    }

    res.status(201).json({
      success: true,
      data: serializeExperience(populated, req.user),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', validate({ body: editExperienceSchema }), async (req, res, next) => {
  try {
    const exp = await InterviewExperience.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!exp) {
      throw Errors.notFound('Interview experience not found.');
    }
    const isOwner = exp.authorId.toString() === req.user._id.toString();
    const isAdmin = ['admin', 'superadmin'].includes(req.user.role);
    if (!isOwner && !isAdmin) {
      throw Errors.forbidden('You can only edit your own interview stories.');
    }

    Object.assign(exp, req.body, { lastUpdated: new Date() });
    await exp.save();

    const populated = await InterviewExperience.findById(exp._id).populate(
      'authorId',
      'name role department graduationYear isSample'
    );
    res.json({ success: true, data: serializeExperience(populated, req.user) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const exp = await InterviewExperience.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!exp) {
      throw Errors.notFound('Interview experience not found.');
    }
    const isOwner = exp.authorId.toString() === req.user._id.toString();
    const isAdmin = ['admin', 'superadmin'].includes(req.user.role);
    if (!isOwner && !isAdmin) {
      throw Errors.forbidden('You can only delete your own interview stories.');
    }

    await exp.deleteOne();
    res.json({ success: true, data: { deleted: true, id: req.params.id } });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/moderate',
  requireRole('admin', 'superadmin'),
  validate({ body: moderateSchema }),
  async (req, res, next) => {
    try {
      const exp = await InterviewExperience.findOne({
        _id: req.params.id,
        ...req.collegeFilter,
      }).populate('authorId', 'name role department graduationYear');

      if (!exp) {
        throw Errors.notFound('Interview experience not found in your college.');
      }

      applyModerationDecision({
        experience: exp,
        action: req.body.action,
        moderatorId: req.user._id,
        moderatorRole: req.user.role,
        reason: req.body.reason,
        updates: req.body.updates,
      });

      await exp.save();

      await recordAudit({
        collegeId: req.collegeId,
        actorId: req.user._id,
        actorRole: req.user.role,
        action: `EXPERIENCE_${req.body.action.toUpperCase()}`,
        resourceType: 'InterviewExperience',
        resourceId: exp._id,
        metadata: { reason: req.body.reason, verificationStatus: exp.verificationStatus },
        req,
      });

      if (exp.authorId?._id) {
        await Notification.create({
          collegeId: req.collegeId,
          userId: exp.authorId._id,
          title: `Story moderation update: ${exp.companyName}`,
          message:
            req.body.action === 'approve'
              ? `Your ${exp.role} experience was approved${exp.isVerifiedPost ? ' with a Verified Alumni badge' : ''}.`
              : req.body.action === 'reject'
                ? `Your ${exp.role} experience was not approved.${req.body.reason ? ` Reason: ${req.body.reason}` : ''}`
                : req.body.action === 'request_correction'
                  ? `Correction requested on your ${exp.role} experience.${req.body.reason ? ` Feedback: ${req.body.reason}` : ''}`
                  : `An officer updated your ${exp.role} story.${req.body.reason ? ` Note: ${req.body.reason}` : ''}`,
          type: 'moderation_result',
          link: '/experiences',
        });
      }

      res.json({ success: true, data: serializeExperience(exp, req.user) });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/:id/upvote', async (req, res, next) => {
  try {
    const exp = await InterviewExperience.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!exp) throw Errors.notFound('Interview experience not found.');

    const uid = req.user._id.toString();
    const exists = exp.upvotes.some((u) => u.toString() === uid);
    exp.upvotes = exists
      ? exp.upvotes.filter((u) => u.toString() !== uid)
      : [...exp.upvotes, req.user._id];
    await exp.save();

    res.json({
      success: true,
      data: { id: exp._id.toString(), upvoteCount: exp.upvotes.length, hasUpvoted: !exists },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/bookmark', async (req, res, next) => {
  try {
    const exp = await InterviewExperience.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!exp) throw Errors.notFound('Interview experience not found.');

    const uid = req.user._id.toString();
    const exists = (exp.bookmarks || []).some((u) => u.toString() === uid);
    exp.bookmarks = exists
      ? exp.bookmarks.filter((u) => u.toString() !== uid)
      : [...(exp.bookmarks || []), req.user._id];
    await exp.save();

    res.json({
      success: true,
      data: {
        id: exp._id.toString(),
        bookmarkCount: exp.bookmarks.length,
        hasBookmarked: !exists,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/comments', validate({ body: commentSchema }), async (req, res, next) => {
  try {
    const exp = await InterviewExperience.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!exp) throw Errors.notFound('Interview experience not found.');

    exp.comments.push({
      authorId: req.user._id,
      authorName: req.user.name,
      authorRole: req.user.role,
      text: req.body.text,
    });
    await exp.save();

    const populated = await InterviewExperience.findById(exp._id).populate(
      'authorId',
      'name role department graduationYear isSample'
    );
    res.status(201).json({ success: true, data: serializeExperience(populated, req.user) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/report', validate({ body: reportSchema }), async (req, res, next) => {
  try {
    const exp = await InterviewExperience.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!exp) throw Errors.notFound('Interview experience not found.');

    exp.reports.push({
      reporterId: req.user._id,
      reason: req.body.reason,
    });
    await exp.save();

    await notifySuperAdmins({
      collegeId: exp.collegeId,
      title: `Reported Experience: ${exp.companyName}`,
      message: `${req.user.name} reported an interview experience (${req.body.reason}).`,
      type: 'warning',
      link: '/superadmin/colleges?tab=experiences',
    });

    res.status(201).json({
      success: true,
      data: { message: 'Report submitted to your college placement team.' },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
