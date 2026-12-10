import express from 'express';
import { z } from 'zod';
import { requireAuth, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Application, Company, Notification, PlacementDrive } from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import {
  computeApplicationFunnel,
  KANBAN_STAGES,
  normalizeApplicationStage,
  serializeApplicationsToCsv,
} from '../services/applications.service.js';

const router = express.Router();
router.use(requireAuth, scopeCollege);

const createApplicationSchema = z.object({
  driveId: z.string().trim().optional(),
  companyId: z.string().trim().optional(),
  companyName: z.string().trim().min(2).max(140),
  role: z.string().trim().min(2).max(120),
  packageLpa: z.coerce.number().min(0).max(300).optional().default(0),
  status: z.enum(KANBAN_STAGES).default('applied'),
  currentRound: z.string().trim().max(120).optional().default('Applied'),
  appliedAt: z.string().optional(),
  nextRoundDate: z.string().optional(),
  reminderAt: z.string().optional(),
  notes: z.string().trim().max(1500).optional().default(''),
});

const updateApplicationSchema = z.object({
  status: z.enum(KANBAN_STAGES).optional(),
  currentRound: z.string().trim().max(120).optional(),
  nextRoundDate: z.string().nullable().optional(),
  reminderAt: z.string().nullable().optional(),
  notes: z.string().trim().max(1500).optional(),
  roundOutcomes: z
    .array(
      z.object({
        roundName: z.string().trim().min(1),
        outcome: z.enum(['pending', 'cleared', 'failed']),
        date: z.string().nullable().optional(),
        notes: z.string().trim().max(400).optional().default(''),
      })
    )
    .optional(),
});

router.get('/export.csv', async (req, res, next) => {
  try {
    const apps = await Application.find({ ...req.collegeFilter, studentId: req.user._id })
      .populate({
        path: 'driveId',
        populate: { path: 'companyId', select: 'name' },
      })
      .populate('companyId', 'name')
      .sort({ updatedAt: -1 })
      .lean();

    const csv = serializeApplicationsToCsv(apps);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="ascendra-applications.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 50, 100);
    const { status, search } = req.query;

    const filter = { ...req.collegeFilter, studentId: req.user._id };
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (search) {
      const safeSearch = escapeRegex(search);
      filter.$or = [
        { companyName: { $regex: safeSearch, $options: 'i' } },
        { role: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const [items, total, allForFunnel] = await Promise.all([
      Application.find(filter)
        .populate({
          path: 'driveId',
          populate: { path: 'companyId', select: 'name tier isSample' },
        })
        .populate('companyId', 'name tier isSample')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Application.countDocuments(filter),
      Application.find({ ...req.collegeFilter, studentId: req.user._id }).lean(),
    ]);

    const normalized = items.map((app) => ({
      ...app,
      id: app._id.toString(),
      stage: normalizeApplicationStage(app.status),
      companyDisplay:
        app.companyName || app.driveId?.companyId?.name || app.companyId?.name || 'Company',
      roleDisplay: app.role || app.driveId?.role || 'Role',
      packageDisplay: app.packageLpa || app.driveId?.packageLpa || 0,
    }));

    res.json({
      success: true,
      data: {
        items: normalized,
        pagination: buildPaginationMeta({ page, limit, total }),
        funnel: computeApplicationFunnel(allForFunnel),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', validate({ body: createApplicationSchema }), async (req, res, next) => {
  try {
    let companyId = req.body.companyId || undefined;
    if (!companyId) {
      const comp = await Company.findOne({
        $or: [{ ...req.collegeFilter }, { isGlobalCatalog: true }],
        name: { $regex: `^${escapeRegex(req.body.companyName)}$`, $options: 'i' },
      }).select('_id');
      companyId = comp?._id;
    }

    if (req.body.driveId) {
      const drive = await PlacementDrive.findOne({ _id: req.body.driveId, ...req.collegeFilter });
      if (!drive) throw Errors.notFound('Placement drive not found in your college.');
    }

    const app = await Application.create({
      collegeId: req.collegeId,
      studentId: req.user._id,
      driveId: req.body.driveId || undefined,
      companyId,
      companyName: req.body.companyName,
      role: req.body.role,
      packageLpa: req.body.packageLpa,
      status: req.body.status,
      currentRound: req.body.currentRound,
      appliedAt: req.body.appliedAt ? new Date(req.body.appliedAt) : new Date(),
      nextRoundDate: req.body.nextRoundDate ? new Date(req.body.nextRoundDate) : undefined,
      reminderAt: req.body.reminderAt ? new Date(req.body.reminderAt) : undefined,
      notes: req.body.notes,
      lastUpdated: new Date(),
    });

    if (app.reminderAt) {
      await Notification.create({
        collegeId: req.collegeId,
        userId: req.user._id,
        title: `Reminder set: ${app.companyName}`,
        message: `Follow-up reminder scheduled for ${app.role} on ${app.reminderAt.toDateString()}.`,
        type: 'reminder',
        link: '/drives',
      });
    }

    res.status(201).json({
      success: true,
      data: { ...app.toObject(), id: app._id.toString(), stage: normalizeApplicationStage(app.status) },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', validate({ body: updateApplicationSchema }), async (req, res, next) => {
  try {
    const app = await Application.findOne({
      _id: req.params.id,
      ...req.collegeFilter,
      studentId: req.user._id,
    });
    if (!app) {
      throw Errors.notFound('Application not found.');
    }

    const prevReminder = app.reminderAt ? app.reminderAt.toISOString() : null;

    if (req.body.status !== undefined) app.status = req.body.status;
    if (req.body.currentRound !== undefined) app.currentRound = req.body.currentRound;
    if (req.body.notes !== undefined) app.notes = req.body.notes;
    if (req.body.nextRoundDate !== undefined) {
      app.nextRoundDate = req.body.nextRoundDate ? new Date(req.body.nextRoundDate) : undefined;
    }
    if (req.body.reminderAt !== undefined) {
      app.reminderAt = req.body.reminderAt ? new Date(req.body.reminderAt) : undefined;
      app.reminderSent = false;
    }
    if (req.body.roundOutcomes !== undefined) {
      app.roundOutcomes = req.body.roundOutcomes.map((ro) => ({
        ...ro,
        date: ro.date ? new Date(ro.date) : undefined,
      }));
    }
    app.lastUpdated = new Date();
    await app.save();

    const nextReminder = app.reminderAt ? app.reminderAt.toISOString() : null;
    if (nextReminder && nextReminder !== prevReminder) {
      await Notification.create({
        collegeId: req.collegeId,
        userId: req.user._id,
        title: `Interview reminder: ${app.companyName || 'Application'}`,
        message: `Scheduled reminder for ${app.role || 'role'} on ${app.reminderAt.toDateString()}.`,
        type: 'reminder',
        link: '/drives',
      });
    }

    res.json({
      success: true,
      data: { ...app.toObject(), id: app._id.toString(), stage: normalizeApplicationStage(app.status) },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Application.findOneAndDelete({
      _id: req.params.id,
      ...req.collegeFilter,
      studentId: req.user._id,
    });
    if (!deleted) {
      throw Errors.notFound('Application not found.');
    }
    res.json({ success: true, data: { deleted: true, id: req.params.id } });
  } catch (err) {
    next(err);
  }
});

export default router;
