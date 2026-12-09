import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth, requireRole, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  Application,
  AuditLog,
  Company,
  DSA_TOPICS,
  InterviewExperience,
  Notification,
  PlacementDrive,
  Question,
  Round,
  User,
} from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { serializeUser } from '../utils/serializeUser.js';
import { recordAudit } from '../utils/audit.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { buildCsv, parseCsvText } from '../utils/csv.js';

const router = express.Router();
router.use(requireAuth, scopeCollege, requireRole('admin', 'superadmin'));

const csvUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

const updateUserSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(['student', 'alumni', 'admin']).optional(),
});

const companySchema = z.object({
  name: z.string().trim().min(2).max(140),
  industry: z.string().trim().max(80).default('Technology'),
  website: z.string().trim().max(250).optional().default(''),
  tier: z.enum(['dream', 'super_dream', 'core', 'startup']).default('core'),
  visitingStatus: z.enum(['active', 'upcoming', 'past']).default('active'),
  averagePackageLpa: z.coerce.number().min(0).max(300).default(8),
  rolesOffered: z.array(z.string().trim()).optional().default([]),
  requiredSkills: z.array(z.string().trim()).optional().default([]),
  description: z.string().trim().max(1200).optional().default(''),
});

const driveSchema = z.object({
  companyId: z.string().trim().min(1),
  title: z.string().trim().min(3).max(180),
  role: z.string().trim().min(2).max(120),
  packageLpa: z.coerce.number().min(0).max(300),
  location: z.string().trim().max(100).default('Hybrid'),
  workMode: z.enum(['onsite', 'hybrid', 'remote']).default('hybrid'),
  status: z.enum(['upcoming', 'open', 'ongoing', 'completed', 'cancelled']).default('open'),
  minCgpa: z.coerce.number().min(0).max(10).default(6.5),
  deadline: z.string().optional(),
  description: z.string().trim().max(2000).optional().default(''),
});

const roundSchema = z.object({
  driveId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(120),
  type: z.enum(['aptitude', 'coding', 'technical', 'hr', 'group_discussion']).default('technical'),
  order: z.coerce.number().int().min(1).default(1),
  durationMinutes: z.coerce.number().int().min(5).max(360).default(60),
  instructions: z.string().trim().max(1000).optional().default(''),
});

const questionSchema = z.object({
  companyId: z.string().trim().optional(),
  roundType: z.enum(['aptitude', 'coding', 'technical', 'hr', 'group_discussion']).default('coding'),
  title: z.string().trim().min(3).max(200),
  prompt: z.string().trim().min(3),
  category: z
    .enum(['dsa', 'system_design', 'core_cs', 'aptitude', 'behavioral', 'hr'])
    .default('dsa'),
  dsaTopic: z.enum([...DSA_TOPICS, '']).optional().default(''),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  tags: z.array(z.string().trim()).optional().default([]),
  reportedCount: z.coerce.number().int().min(1).default(1),
});

router.get('/overview', async (req, res, next) => {
  try {
    const [
      studentsCount,
      alumniCount,
      activeDrivesCount,
      applicationsCount,
      pendingExperiencesCount,
      companiesCount,
      questionsCount,
    ] = await Promise.all([
      User.countDocuments({ ...req.collegeFilter, role: 'student' }),
      User.countDocuments({ ...req.collegeFilter, role: 'alumni' }),
      PlacementDrive.countDocuments({ ...req.collegeFilter, status: { $in: ['open', 'upcoming'] } }),
      Application.countDocuments({ ...req.collegeFilter }),
      InterviewExperience.countDocuments({ ...req.collegeFilter, verificationStatus: 'pending' }),
      Company.countDocuments({ ...req.collegeFilter }),
      Question.countDocuments({ ...req.collegeFilter }),
    ]);

    res.json({
      success: true,
      data: {
        studentsCount,
        alumniCount,
        activeDrivesCount,
        applicationsCount,
        pendingExperiencesCount,
        companiesCount,
        questionsCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/analytics', async (req, res, next) => {
  try {
    const [activeUsers, totalUsers, experiencesCount, approvedExperiences, popularCompanies, stageCounts] =
      await Promise.all([
        User.countDocuments({ ...req.collegeFilter, isActive: true }),
        User.countDocuments({ ...req.collegeFilter }),
        InterviewExperience.countDocuments({ ...req.collegeFilter }),
        InterviewExperience.countDocuments({ ...req.collegeFilter, verificationStatus: 'approved' }),
        Application.aggregate([
          { $match: { collegeId: req.collegeId } },
          {
            $group: {
              _id: '$companyName',
              applications: { $sum: 1 },
            },
          },
          { $sort: { applications: -1 } },
          { $limit: 6 },
        ]),
        Application.aggregate([
          { $match: { collegeId: req.collegeId } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
      ]);

    res.json({
      success: true,
      data: {
        activeUsers,
        totalUsers,
        submissionsTotal: experiencesCount,
        approvedSubmissions: approvedExperiences,
        popularCompanies: popularCompanies
          .filter((c) => c._id)
          .map((c) => ({ company: c._id, applications: c.applications })),
        applicationsByStage: stageCounts.map((s) => ({ stage: s._id, count: s.count })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Users
router.get('/users', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12, 50);
    const { search, role } = req.query;
    const filter = { ...req.collegeFilter };
    if (role && role !== 'all') filter.role = role;
    if (search) {
      const escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { email: { $regex: escaped, $options: 'i' } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .populate('collegeId', 'name code city isSample')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: users.map(serializeUser),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', validate({ body: updateUserSchema }), async (req, res, next) => {
  try {
    const target = await User.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!target) throw Errors.notFound('User not found in your college.');
    if (target._id.toString() === req.user._id.toString()) {
      throw Errors.badRequest('You cannot modify your own role or active status here.');
    }

    if (req.body.isActive !== undefined) target.isActive = req.body.isActive;
    if (req.body.role !== undefined) target.role = req.body.role;
    await target.save();

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'ADMIN_USER_UPDATED',
      resourceType: 'User',
      resourceId: target._id,
      metadata: req.body,
      req,
    });

    res.json({ success: true, data: serializeUser(target) });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/status', validate({ body: updateUserSchema }), async (req, res, next) => {
  try {
    const target = await User.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!target) throw Errors.notFound('User not found in your college.');
    if (target._id.toString() === req.user._id.toString()) {
      throw Errors.badRequest('You cannot deactivate your own account.');
    }

    target.isActive = Boolean(req.body.isActive);
    await target.save();

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: target.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      resourceType: 'User',
      resourceId: target._id,
      req,
    });

    res.json({ success: true, data: serializeUser(target) });
  } catch (err) {
    next(err);
  }
});

// CRUD: Companies
router.post('/companies', validate({ body: companySchema }), async (req, res, next) => {
  try {
    const company = await Company.create({
      collegeId: req.collegeId,
      ...req.body,
      source: 'Campus Placement Cell',
      lastUpdated: new Date(),
    });
    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COMPANY_CREATED',
      resourceType: 'Company',
      resourceId: company._id,
      req,
    });
    res.status(201).json({ success: true, data: company });
  } catch (err) {
    next(err);
  }
});

router.patch('/companies/:id', validate({ body: companySchema.partial() }), async (req, res, next) => {
  try {
    const updated = await Company.findOneAndUpdate(
      { _id: req.params.id, ...req.collegeFilter },
      { $set: { ...req.body, lastUpdated: new Date() } },
      { new: true }
    );
    if (!updated) throw Errors.notFound('Company not found.');
    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COMPANY_UPDATED',
      resourceType: 'Company',
      resourceId: updated._id,
      req,
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/companies/:id', async (req, res, next) => {
  try {
    const deleted = await Company.findOneAndDelete({ _id: req.params.id, ...req.collegeFilter });
    if (!deleted) throw Errors.notFound('Company not found.');
    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COMPANY_DELETED',
      resourceType: 'Company',
      resourceId: req.params.id,
      req,
    });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// CRUD: Drives & Rounds
router.post('/drives', validate({ body: driveSchema }), async (req, res, next) => {
  try {
    const company = await Company.findOne({ _id: req.body.companyId, ...req.collegeFilter });
    if (!company) throw Errors.notFound('Company not found in your college.');

    const drive = await PlacementDrive.create({
      collegeId: req.collegeId,
      companyId: company._id,
      title: req.body.title,
      role: req.body.role,
      packageLpa: req.body.packageLpa,
      location: req.body.location,
      workMode: req.body.workMode,
      status: req.body.status,
      eligibility: { minCgpa: req.body.minCgpa },
      deadline: req.body.deadline ? new Date(req.body.deadline) : undefined,
      description: req.body.description,
      createdBy: req.user._id,
    });

    const students = await User.find({ ...req.collegeFilter, role: 'student', isActive: true })
      .select('_id')
      .limit(200);
    if (students.length > 0) {
      await Notification.insertMany(
        students.map((s) => ({
          collegeId: req.collegeId,
          userId: s._id,
          title: `New drive: ${company.name}`,
          message: `${drive.role} (${drive.packageLpa} LPA) is now open for applications.`,
          type: 'new_drive',
          link: '/drives',
        }))
      );
    }

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'DRIVE_CREATED',
      resourceType: 'PlacementDrive',
      resourceId: drive._id,
      req,
    });
    res.status(201).json({ success: true, data: drive });
  } catch (err) {
    next(err);
  }
});

router.delete('/drives/:id', async (req, res, next) => {
  try {
    const deleted = await PlacementDrive.findOneAndDelete({
      _id: req.params.id,
      ...req.collegeFilter,
    });
    if (!deleted) throw Errors.notFound('Drive not found.');
    await Round.deleteMany({ driveId: req.params.id, ...req.collegeFilter });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

router.get('/rounds', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 20, 50);
    const filter = { ...req.collegeFilter };
    if (req.query.driveId) filter.driveId = req.query.driveId;
    const [items, total] = await Promise.all([
      Round.find(filter)
        .populate('driveId', 'title role')
        .sort({ driveId: 1, order: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Round.countDocuments(filter),
    ]);
    res.json({
      success: true,
      data: { items, pagination: buildPaginationMeta({ page, limit, total }) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/rounds', validate({ body: roundSchema }), async (req, res, next) => {
  try {
    const drive = await PlacementDrive.findOne({ _id: req.body.driveId, ...req.collegeFilter });
    if (!drive) throw Errors.notFound('Drive not found.');
    const round = await Round.create({ collegeId: req.collegeId, ...req.body });
    res.status(201).json({ success: true, data: round });
  } catch (err) {
    next(err);
  }
});

router.delete('/rounds/:id', async (req, res, next) => {
  try {
    const deleted = await Round.findOneAndDelete({ _id: req.params.id, ...req.collegeFilter });
    if (!deleted) throw Errors.notFound('Round not found.');
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// CRUD: Questions
router.get('/questions', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12, 50);
    const filter = { ...req.collegeFilter };
    if (req.query.category && req.query.category !== 'all') filter.category = req.query.category;
    if (req.query.search) {
      filter.title = {
        $regex: String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        $options: 'i',
      };
    }

    const [items, total] = await Promise.all([
      Question.find(filter)
        .populate('companyId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Question.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: { items, pagination: buildPaginationMeta({ page, limit, total }) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/questions', validate({ body: questionSchema }), async (req, res, next) => {
  try {
    const question = await Question.create({
      collegeId: req.collegeId,
      ...req.body,
      companyId: req.body.companyId || undefined,
      createdBy: req.user._id,
    });
    res.status(201).json({ success: true, data: question });
  } catch (err) {
    next(err);
  }
});

router.delete('/questions/:id', async (req, res, next) => {
  try {
    const deleted = await Question.findOneAndDelete({ _id: req.params.id, ...req.collegeFilter });
    if (!deleted) throw Errors.notFound('Question not found.');
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Bulk CSV Import (companies or questions) with row-level Zod validation + error report CSV
const csvCompanyRowSchema = z.object({
  name: z.string().trim().min(2, 'Company name is required'),
  industry: z.string().trim().default('Technology'),
  tier: z.enum(['dream', 'super_dream', 'core', 'startup']).default('core'),
  visitingStatus: z.enum(['active', 'upcoming', 'past']).default('active'),
  averagePackageLpa: z.coerce.number().min(0, 'Package must be >= 0'),
  rolesOffered: z.string().optional().default(''),
});

const csvQuestionRowSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 chars'),
  prompt: z.string().trim().min(3, 'Prompt is required'),
  category: z.enum(['dsa', 'system_design', 'core_cs', 'aptitude', 'behavioral', 'hr']).default('dsa'),
  dsaTopic: z.enum([...DSA_TOPICS, '']).optional().default(''),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  roundType: z.enum(['aptitude', 'coding', 'technical', 'hr', 'group_discussion']).default('coding'),
});

router.post('/import/:entity', csvUpload.single('file'), async (req, res, next) => {
  try {
    const { entity } = req.params;
    if (!['companies', 'questions'].includes(entity)) {
      throw Errors.badRequest('Import supports only companies or questions.');
    }

    const csvText = req.file ? req.file.buffer.toString('utf8') : String(req.body?.csvText || '');
    if (!csvText.trim()) {
      throw Errors.badRequest('Please provide a CSV file or CSV text.');
    }

    const { rows } = parseCsvText(csvText);
    if (rows.length === 0) {
      throw Errors.badRequest('No data rows found in the CSV.');
    }

    const errors = [];
    let importedCount = 0;

    for (const row of rows) {
      try {
        if (entity === 'companies') {
          const parsed = csvCompanyRowSchema.parse(row.raw);
          await Company.findOneAndUpdate(
            { collegeId: req.collegeId, name: parsed.name },
            {
              $set: {
                industry: parsed.industry,
                tier: parsed.tier,
                visitingStatus: parsed.visitingStatus,
                averagePackageLpa: parsed.averagePackageLpa,
                rolesOffered: parsed.rolesOffered
                  .split('|')
                  .map((r) => r.trim())
                  .filter(Boolean),
                source: 'CSV Import',
                lastUpdated: new Date(),
              },
            },
            { upsert: true, new: true }
          );
        } else {
          const parsed = csvQuestionRowSchema.parse(row.raw);
          await Question.create({
            collegeId: req.collegeId,
            ...parsed,
            createdBy: req.user._id,
            source: 'CSV Import',
            lastUpdated: new Date(),
          });
        }
        importedCount += 1;
      } catch (err) {
        const message =
          err instanceof z.ZodError
            ? err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ')
            : err.message;
        errors.push({
          rowNumber: row.rowNumber,
          message,
          raw: JSON.stringify(row.raw),
        });
      }
    }

    const errorReportCsv = errors.length
      ? buildCsv(
          ['Row', 'Error', 'RawData'],
          errors.map((e) => [e.rowNumber, e.message, e.raw])
        )
      : '';

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: `CSV_IMPORT_${entity.toUpperCase()}`,
      resourceType: entity,
      metadata: { importedCount, failedCount: errors.length },
      req,
    });

    res.json({
      success: true,
      data: {
        entity,
        importedCount,
        failedCount: errors.length,
        errors,
        errorReportCsv,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Audit Logs
router.get('/audit-logs', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 50);
    const filter = { ...req.collegeFilter };
    if (req.query.action) {
      filter.action = {
        $regex: String(req.query.action).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        $options: 'i',
      };
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actorId', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: logs,
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
