import express from 'express';
import { z } from 'zod';
import { requireAuth, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { User } from '../models/index.js';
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
  department: z.string().trim().max(80).optional(),
  graduationYear: z.coerce.number().int().min(1990).max(2040).nullable().optional(),
  cgpa: z.coerce.number().min(0).max(10).nullable().optional(),
  bio: z.string().trim().max(500).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  targetRoles: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
  links: z
    .object({
      linkedin: optionalUrlSchema.optional(),
      github: optionalUrlSchema.optional(),
      portfolio: optionalUrlSchema.optional(),
      leetcode: optionalUrlSchema.optional(),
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
    const user = await User.findOne({ _id: req.user._id, ...req.collegeFilter }).populate(
      'collegeId',
      'name code city isSample'
    );
    res.json({ success: true, data: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.patch('/', validate({ body: updateProfileSchema }), async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (updates.links) {
      updates.links = {
        linkedin: updates.links.linkedin ?? req.user.links?.linkedin ?? '',
        github: updates.links.github ?? req.user.links?.github ?? '',
        portfolio: updates.links.portfolio ?? req.user.links?.portfolio ?? '',
        leetcode: updates.links.leetcode ?? req.user.links?.leetcode ?? '',
      };
    }

    const updated = await User.findOneAndUpdate(
      { _id: req.user._id, ...req.collegeFilter },
      { $set: updates },
      { new: true, runValidators: true }
    ).populate('collegeId', 'name code city isSample');

    await recordAudit({
      collegeId: req.collegeId,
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
    const updated = await User.findOneAndUpdate(
      { _id: req.user._id, ...req.collegeFilter },
      { $set: { themePreference: req.body.themePreference } },
      { new: true }
    ).populate('collegeId', 'name code city isSample');

    res.json({ success: true, data: serializeUser(updated) });
  } catch (err) {
    next(err);
  }
});

export default router;
