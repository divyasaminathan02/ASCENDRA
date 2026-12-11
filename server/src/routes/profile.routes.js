import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { College, Connection, Post, User } from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { serializeUser } from '../utils/serializeUser.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

const optionalUrlSchema = z
  .string()
  .trim()
  .max(250)
  .refine((v) => v === '' || /^https?:\/\/.+/i.test(v), 'Must start with http:// or https://');

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  headline: z.string().trim().max(180).optional(),
  location: z.string().trim().max(120).optional(),
  avatarUrl: optionalUrlSchema.optional(),
  coverImageUrl: optionalUrlSchema.optional(),
  interestedCollegeIds: z.array(z.string().trim()).max(10).optional(),
  interestedDegree: z.string().trim().max(100).optional(),
  interestedDepartment: z.string().trim().max(100).optional(),
  expectedAdmissionYear: z.coerce.number().int().min(2020).max(2040).nullable().optional(),
  degree: z.string().trim().max(100).optional(),
  department: z.string().trim().max(100).optional(),
  admissionYear: z.coerce.number().int().min(1980).max(2040).nullable().optional(),
  graduationYear: z.coerce.number().int().min(1980).max(2040).nullable().optional(),
  currentAcademicYear: z.string().trim().max(40).optional(),
  currentSemester: z.string().trim().max(40).optional(),
  cgpa: z.coerce.number().min(0).max(10).nullable().optional(),
  currentCompany: z.string().trim().max(140).optional(),
  currentJobRole: z.string().trim().max(120).optional(),
  isOpenToMentor: z.boolean().optional(),
  mentorshipTopics: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
  bio: z.string().trim().max(800).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  targetRoles: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
  education: z
    .array(
      z.object({
        collegeName: z.string().trim().min(1).max(160),
        degree: z.string().trim().max(100).optional().default(''),
        department: z.string().trim().max(100).optional().default(''),
        startYear: z.coerce.number().int().min(1980).max(2040).nullable().optional(),
        endYear: z.coerce.number().int().min(1980).max(2045).nullable().optional(),
        grade: z.string().trim().max(40).optional().default(''),
      })
    )
    .max(10)
    .optional(),
  projects: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(140),
        description: z.string().trim().max(600).optional().default(''),
        techStack: z.array(z.string().trim()).max(15).optional().default([]),
        url: optionalUrlSchema.optional().default(''),
      })
    )
    .max(15)
    .optional(),
  certifications: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(140),
        issuer: z.string().trim().max(140).optional().default(''),
        year: z.coerce.number().int().min(1990).max(2040).nullable().optional(),
        credentialUrl: optionalUrlSchema.optional().default(''),
      })
    )
    .max(15)
    .optional(),
  internships: z
    .array(
      z.object({
        company: z.string().trim().min(1).max(140),
        role: z.string().trim().max(120).optional().default(''),
        duration: z.string().trim().max(80).optional().default(''),
        description: z.string().trim().max(600).optional().default(''),
      })
    )
    .max(10)
    .optional(),
  links: z
    .object({
      linkedin: optionalUrlSchema.optional(),
      github: optionalUrlSchema.optional(),
      portfolio: optionalUrlSchema.optional(),
      leetcode: optionalUrlSchema.optional(),
    })
    .optional(),
  privacySettings: z
    .object({
      profileVisibility: z.enum(['public', 'college', 'connections']).optional(),
      showEmailToConnections: z.boolean().optional(),
      allowMentorshipRequests: z.boolean().optional(),
    })
    .optional(),
  themePreference: z.enum(['light', 'dark', 'system']).optional(),
});

const themeSchema = z.object({
  themePreference: z.enum(['light', 'dark', 'system']),
});

router.use(requireAuth, scopeCollege);

router.get('/', async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('collegeId', 'name code city state logoUrl isSample')
      .populate('interestedCollegeIds', 'name code city state logoUrl');
    res.json({ success: true, data: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/member/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw Errors.badRequest('Invalid member id.');
    }
    const member = await User.findOne({ _id: req.params.id, isActive: true })
      .populate('collegeId', 'name code city state logoUrl isSample')
      .populate('interestedCollegeIds', 'name code city state logoUrl');

    if (!member) {
      throw Errors.notFound('Member profile not found.');
    }

    const isSelf = member._id.toString() === req.user._id.toString();
    const connection = isSelf
      ? null
      : await Connection.findOne({
          $or: [
            { requesterId: req.user._id, recipientId: member._id },
            { requesterId: member._id, recipientId: req.user._id },
          ],
        }).lean();

    const isConnected = connection?.status === 'accepted';
    const sameCollege =
      req.collegeId && member.collegeId?._id?.toString() === req.collegeId.toString();

    const visibility = member.privacySettings?.profileVisibility || 'public';
    if (!isSelf && visibility === 'connections' && !isConnected) {
      throw Errors.forbidden('This profile is only visible to accepted connections.');
    }
    if (!isSelf && visibility === 'college' && !sameCollege && !isConnected) {
      throw Errors.forbidden('This profile is limited to members of the same college.');
    }

    const showEmail =
      isSelf || (isConnected && Boolean(member.privacySettings?.showEmailToConnections));

    const recentPosts = await Post.find({
      authorId: member._id,
      moderationStatus: 'active',
      ...(sameCollege || isSelf ? {} : { visibility: 'public' }),
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    res.json({
      success: true,
      data: {
        profile: serializeUser(member, { includePrivate: showEmail }),
        connectionStatus: isSelf ? 'self' : connection?.status || 'none',
        connectionId: connection?._id?.toString() || null,
        posts: recentPosts.map((p) => ({
          ...p,
          id: p._id.toString(),
          likesCount: p.likes?.length || 0,
          hasLiked: (p.likes || []).some((id) => id.toString() === req.user._id.toString()),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/', validate({ body: updateProfileSchema }), async (req, res, next) => {
  try {
    const updates = { ...req.body };

    if (updates.interestedCollegeIds) {
      const validIds = [];
      for (const cid of updates.interestedCollegeIds) {
        if (mongoose.isValidObjectId(cid)) {
          const exists = await College.exists({ _id: cid, isActive: true });
          if (exists) validIds.push(cid);
        }
      }
      updates.interestedCollegeIds = validIds;
    }

    if (updates.links) {
      updates.links = {
        linkedin: updates.links.linkedin ?? req.user.links?.linkedin ?? '',
        github: updates.links.github ?? req.user.links?.github ?? '',
        portfolio: updates.links.portfolio ?? req.user.links?.portfolio ?? '',
        leetcode: updates.links.leetcode ?? req.user.links?.leetcode ?? '',
      };
    }

    if (updates.privacySettings) {
      updates.privacySettings = {
        profileVisibility:
          updates.privacySettings.profileVisibility ??
          req.user.privacySettings?.profileVisibility ??
          'public',
        showEmailToConnections:
          updates.privacySettings.showEmailToConnections ??
          req.user.privacySettings?.showEmailToConnections ??
          false,
        allowMentorshipRequests:
          updates.privacySettings.allowMentorshipRequests ??
          req.user.privacySettings?.allowMentorshipRequests ??
          true,
      };
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    )
      .populate('collegeId', 'name code city state logoUrl isSample')
      .populate('interestedCollegeIds', 'name code city state logoUrl');

    await recordAudit({
      collegeId: req.collegeId || undefined,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PROFILE_UPDATED',
      resourceType: 'User',
      resourceId: req.user._id,
      req,
    });

    res.json({ success: true, data: serializeUser(updated) });
  } catch (err) {
    next(err);
  }
});

router.patch('/theme', validate({ body: themeSchema }), async (req, res, next) => {
  try {
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { themePreference: req.body.themePreference } },
      { new: true }
    )
      .populate('collegeId', 'name code city state logoUrl isSample')
      .populate('interestedCollegeIds', 'name code city state logoUrl');
    res.json({ success: true, data: serializeUser(updated) });
  } catch (err) {
    next(err);
  }
});

export default router;
