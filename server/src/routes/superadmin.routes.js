import express from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { College, User } from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { serializeUser } from '../utils/serializeUser.js';
import { recordAudit } from '../utils/audit.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const router = express.Router();
router.use(requireAuth, requireRole('superadmin'));

const createCollegeSchema = z.object({
  name: z.string().trim().min(3).max(160),
  code: z.string().trim().min(2).max(24).toUpperCase(),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  domain: z.string().trim().toLowerCase().optional().default(''),
});

const toggleCollegeSchema = z.object({
  isActive: z.boolean(),
});

const createAdminSchema = z.object({
  collegeId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(72),
});

router.get('/colleges', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 50);
    const [colleges, total, counts] = await Promise.all([
      College.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      College.countDocuments(),
      User.aggregate([{ $group: { _id: '$collegeId', totalUsers: { $sum: 1 } } }]),
    ]);
    const countMap = new Map(counts.map((c) => [c._id?.toString(), c.totalUsers]));

    res.json({
      success: true,
      data: {
        items: colleges.map((c) => ({
          ...c,
          id: c._id.toString(),
          usersCount: countMap.get(c._id.toString()) || 0,
        })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/colleges', validate({ body: createCollegeSchema }), async (req, res, next) => {
  try {
    const existing = await College.findOne({ code: req.body.code });
    if (existing) {
      throw Errors.conflict(`College code ${req.body.code} is already in use.`);
    }

    const college = await College.create(req.body);

    await recordAudit({
      collegeId: college._id,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COLLEGE_CREATED',
      resourceType: 'College',
      resourceId: college._id,
      req,
    });

    res.status(201).json({
      success: true,
      data: { ...college.toObject(), id: college._id.toString(), usersCount: 0 },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/colleges/:id', validate({ body: toggleCollegeSchema }), async (req, res, next) => {
  try {
    const college = await College.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: req.body.isActive } },
      { new: true }
    );
    if (!college) throw Errors.notFound('College not found.');
    res.json({ success: true, data: college });
  } catch (err) {
    next(err);
  }
});

router.get('/admins', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 50);
    const [admins, total] = await Promise.all([
      User.find({ role: 'admin' })
        .populate('collegeId', 'name code city isSample')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments({ role: 'admin' }),
    ]);
    res.json({
      success: true,
      data: {
        items: admins.map(serializeUser),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/admins', validate({ body: createAdminSchema }), async (req, res, next) => {
  try {
    const { collegeId, name, email, password } = req.body;
    const college = await College.findById(collegeId);
    if (!college) {
      throw Errors.notFound('Target college not found.');
    }
    const exists = await User.findOne({ email });
    if (exists) {
      throw Errors.conflict('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await User.create({
      collegeId: college._id,
      name,
      email,
      passwordHash,
      role: 'admin',
      isEmailVerified: true,
    });

    const populated = await User.findById(admin._id).populate(
      'collegeId',
      'name code city isSample'
    );

    await recordAudit({
      collegeId: college._id,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COLLEGE_ADMIN_CREATED',
      resourceType: 'User',
      resourceId: admin._id,
      req,
    });

    res.status(201).json({ success: true, data: serializeUser(populated) });
  } catch (err) {
    next(err);
  }
});

export default router;
