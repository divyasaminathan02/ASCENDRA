import express from 'express';
import { z } from 'zod';
import { requireAuth, requireRole, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Company, InterviewExperience, Notification } from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { recordAudit } from '../utils/audit.js';
import {
  applyModerationDecision,
  serializeExperience,
} from '../services/experiences.service.js';

const router = express.Router();
router.use(requireAuth, scopeCollege);

const createExperienceSchema = z.object({
  companyName: z.string().trim().min(2).max(140),
  companyId: z.string().trim().optional(),
  role: z.string().trim().min(2).max(120),
  year: z.coerce.number().int().min(2018).max(2035).default(2026),
  outcome: z.enum(['selected', 'rejected', 'waitlisted', 'ongoing']).default('selected'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  tips: z.string().trim().max(2000).optional().default(''),
  questionsAsked: z.array(z.string().trim().min(1)).max(25).optional().default([]),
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
  action: z.enum(['approve', 'reject', 'edit']),
  reason: z.string().trim().max(500).optional().default(''),
  updates: editExperienceSchema.optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 8, 50);
    const { search, company, role, year, verifiedOnly, bookmarkedOnly, mine } = req.query;

    const filter = { ...req.collegeFilter };
    const isAdmin = ['admin', 'superadmin'].includes(req.user.role);

    if (mine === 'true') {
      filter.authorId = req.user._id;
    } else if (!isAdmin) {
      filter.$or = [{ verificationStatus: 'approved' }, { authorId: req.user._id }];
    }

    if (verifiedOnly === 'true') {
      filter.isVerifiedPost = true;
      filter.verificationStatus = 'approved';
    }
    if (bookmarkedOnly === 'true') {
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
    if (search) {
      const safeSearch = escapeRegex(search);
      const searchCond = [
        { companyName: { $regex: safeSearch, $options: 'i' } },
        { role: { $regex: safeSearch, $options: 'i' } },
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
        .populate('authorId', 'name role department graduationYear isSample')
        .sort({ isVerifiedPost: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      InterviewExperience.countDocuments(filter),
      InterviewExperience.find({ ...req.collegeFilter, verificationStatus: 'approved' })
        .select('companyName role year')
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
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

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

router.post('/', validate({ body: createExperienceSchema }), async (req, res, next) => {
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

    const exp = await InterviewExperience.create({
      collegeId: req.collegeId,
      authorId: req.user._id,
      companyId,
      companyName: req.body.companyName,
      role: req.body.role,
      year: req.body.year,
      outcome: req.body.outcome,
      difficulty: req.body.difficulty,
      roundsSummary: req.body.roundsSummary,
      questionsAsked: req.body.questionsAsked,
      tips: req.body.tips,
      isAnonymous: req.body.isAnonymous,
      isVerifiedPost: false,
      verificationStatus: isAdmin ? 'approved' : 'pending',
      verifiedBy: isAdmin ? req.user._id : undefined,
      source: req.user.role === 'alumni' ? 'Alumni Submission' : 'Student Submission',
      lastUpdated: new Date(),
    });

    const populated = await InterviewExperience.findById(exp._id).populate(
      'authorId',
      'name role department graduationYear isSample'
    );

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

    res.status(201).json({
      success: true,
      data: { message: 'Report submitted to your college placement team.' },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
