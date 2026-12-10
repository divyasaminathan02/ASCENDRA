import express from 'express';
import { z } from 'zod';
import { requireAuth, requireRole, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Application, Company, Notification, PlacementDrive } from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const router = express.Router();
router.use(requireAuth, scopeCollege);

const createDriveSchema = z.object({
  companyName: z.string().trim().min(2).max(140),
  title: z.string().trim().min(3).max(180),
  role: z.string().trim().min(2).max(120),
  packageLpa: z.coerce.number().min(0).max(200),
  location: z.string().trim().max(100).default('Hybrid'),
  workMode: z.enum(['onsite', 'hybrid', 'remote']).default('hybrid'),
  minCgpa: z.coerce.number().min(0).max(10).default(6.0),
  deadline: z.string().optional(),
  description: z.string().trim().max(2000).optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12, 50);
    const { status, search } = req.query;
    const query = { ...req.collegeFilter };
    if (status && status !== 'all') {
      query.status = status;
    }
    if (search) {
      const safeSearch = escapeRegex(search);
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { role: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const [drives, total, myApplications] = await Promise.all([
      PlacementDrive.find(query)
        .populate('companyId', 'name tier industry averagePackageLpa isSample')
        .sort({ deadline: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PlacementDrive.countDocuments(query),
      Application.find({ ...req.collegeFilter, studentId: req.user._id }).lean(),
    ]);

    const appByDrive = new Map(
      myApplications.filter((a) => a.driveId).map((a) => [a.driveId.toString(), a])
    );

    res.json({
      success: true,
      data: {
        items: drives.map((d) => ({
          ...d,
          id: d._id.toString(),
          myApplication: appByDrive.get(d._id.toString()) || null,
        })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireRole('admin', 'superadmin'),
  validate({ body: createDriveSchema }),
  async (req, res, next) => {
    try {
      const { companyName, title, role, packageLpa, location, workMode, minCgpa, deadline, description } =
        req.body;

      let company = await Company.findOne({
        $or: [{ ...req.collegeFilter }, { isGlobalCatalog: true }],
        name: companyName,
      });
      if (!company) {
        company = await Company.create({
          collegeId: req.collegeId,
          name: companyName,
          averagePackageLpa: packageLpa,
        });
      }

      const drive = await PlacementDrive.create({
        collegeId: req.collegeId,
        companyId: company._id,
        title,
        role,
        packageLpa,
        location,
        workMode,
        eligibility: { minCgpa },
        deadline: deadline ? new Date(deadline) : undefined,
        description,
        createdBy: req.user._id,
      });

      const populated = await PlacementDrive.findById(drive._id).populate(
        'companyId',
        'name tier industry averagePackageLpa isSample'
      );

      res.status(201).json({
        success: true,
        data: { ...populated.toObject(), id: populated._id.toString() },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/:id/apply', async (req, res, next) => {
  try {
    const drive = await PlacementDrive.findOne({ _id: req.params.id, ...req.collegeFilter }).populate(
      'companyId',
      'name'
    );
    if (!drive) {
      throw Errors.notFound('Placement drive not found in your college.');
    }

    const existing = await Application.findOne({
      ...req.collegeFilter,
      studentId: req.user._id,
      driveId: drive._id,
    });

    if (existing) {
      throw Errors.conflict('You have already added or applied to this placement drive.');
    }

    const application = await Application.create({
      collegeId: req.collegeId,
      studentId: req.user._id,
      driveId: drive._id,
      companyId: drive.companyId?._id,
      companyName: drive.companyId?.name || drive.title,
      role: drive.role,
      packageLpa: drive.packageLpa,
      status: 'applied',
      currentRound: 'Applied',
      isSample: Boolean(drive.isSample),
    });

    await Notification.create({
      collegeId: req.collegeId,
      userId: req.user._id,
      title: `Application tracked: ${drive.companyId?.name || drive.title}`,
      message: `Your ${drive.role} application is now in your Kanban tracker.`,
      type: 'new_drive',
      link: '/drives',
    });

    res.status(201).json({ success: true, data: application });
  } catch (err) {
    next(err);
  }
});

export default router;
