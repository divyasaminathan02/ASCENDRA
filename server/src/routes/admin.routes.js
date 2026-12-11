import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth, requireCollegeAdminScope, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  Application,
  AuditLog,
  College,
  CollegeAssessment,
  CollegeAssessmentAttempt,
  Company,
  Department,
  DSA_TOPICS,
  InterviewExperience,
  Notification,
  PlacementDrive,
  PlacementRecord,
  PLACEMENT_DATA_CLASSIFICATIONS,
  Question,
  RECRUITMENT_TYPES,
  Round,
  SourceDocument,
  User,
  VERIFICATION_STATUSES,
} from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { serializeUser } from '../utils/serializeUser.js';
import { recordAudit } from '../utils/audit.js';
import { escapeRegex } from '../utils/regex.js';
import { notifySuperAdmins } from '../utils/notifications.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { buildCsv, parseCsvText } from '../utils/csv.js';
import { buildRevisionSnapshot, serializePlacementRecord } from '../services/placementIntelligence.service.js';
import { buildTabularExport } from '../services/adminReports.service.js';
import { findMatchingGlobalCompany } from '../services/companySync.service.js';
import { serializeExperience } from '../services/experiences.service.js';
import {
  evidenceUpload,
  extractPlacementReportData,
  saveEvidenceDocumentFile,
} from '../services/placementReportParser.service.js';

const router = express.Router();
router.use(requireAuth, requireRole('admin', 'superadmin'), requireCollegeAdminScope);

const csvUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

const updateUserSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(['student', 'alumni']).optional(),
});

const companySchema = z.object({
  name: z.string().trim().min(2).max(140),
  industry: z.string().trim().max(80).default('Technology'),
  domain: z.string().trim().max(160).optional().default(''),
  website: z.string().trim().max(250).optional().default(''),
  tier: z.enum(['dream', 'super_dream', 'core', 'startup']).default('core'),
  visitingStatus: z.enum(['active', 'upcoming', 'past']).default('active'),
  averagePackageLpa: z.coerce.number().min(0).max(300).default(8),
  rolesOffered: z.array(z.string().trim()).optional().default([]),
  requiredSkills: z.array(z.string().trim()).optional().default([]),
  description: z.string().trim().max(1200).optional().default(''),
});

const sourceDocSchema = z.object({
  title: z.string().trim().min(3).max(240),
  documentType: z
    .enum([
      'official_placement_portal',
      'annual_placement_report',
      'company_wise_report',
      'department_report',
      'placement_brochure',
      'official_notice',
      'recruitment_announcement',
      'official_pdf',
      'placement_cell_submission',
      'nirf_report',
      'other',
    ])
    .default('official_placement_portal'),
  sourceUrl: z.string().trim().url('Please enter a valid official URL').max(600),
  publicationDate: z.string().optional().nullable(),
  academicYear: z.string().trim().min(4).max(20),
  publisher: z.string().trim().max(180).optional().default(''),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('VERIFIED'),
  notes: z.string().trim().max(1000).optional().default(''),
});

const packageSchema = z
  .object({
    compensationType: z
      .enum(['annual_ctc', 'monthly_salary', 'monthly_stipend', 'mixed', 'unspecified'])
      .default('unspecified'),
    packagePeriod: z
      .enum(['annual', 'monthly', 'total_internship', 'unspecified'])
      .optional()
      .default('unspecified'),
    currency: z.string().trim().default('INR'),
    unitLabel: z.string().trim().default('LPA'),
    minCtc: z.coerce.number().min(0).nullable().optional(),
    maxCtc: z.coerce.number().min(0).nullable().optional(),
    fixedPay: z.coerce.number().min(0).nullable().optional(),
    variablePay: z.coerce.number().min(0).nullable().optional(),
    monthlySalary: z.coerce.number().min(0).nullable().optional(),
    internshipStipend: z.coerce.number().min(0).nullable().optional(),
    notes: z.string().trim().max(400).optional().default(''),
  })
  .optional();

const placementRecordSchema = z.object({
  companyId: z.string().trim().min(1),
  recruitmentYear: z.coerce.number().int().min(2000).max(2035),
  academicYear: z.string().trim().min(4).max(20),
  recruitmentType: z.enum(RECRUITMENT_TYPES).optional().default('on_campus'),
  employmentType: z.string().trim().max(80).optional().default('Full Time'),
  jobDescription: z.string().trim().max(3000).optional().default(''),
  jobLocations: z.array(z.string().trim()).optional().default([]),
  department: z.string().trim().max(140).optional().default(''),
  eligibleDegrees: z.array(z.string().trim()).optional().default([]),
  eligibleDepartments: z.array(z.string().trim()).optional().default([]),
  recruiterListed: z.boolean().default(true),
  campusDriveConfirmed: z.boolean().default(true),
  eligibleBranches: z.array(z.string().trim()).optional().default([]),
  studentsEligible: z.coerce.number().int().min(0).nullable().optional(),
  studentsRegistered: z.coerce.number().int().min(0).nullable().optional(),
  studentsAppeared: z.coerce.number().int().min(0).nullable().optional(),
  studentsShortlisted: z.coerce.number().int().min(0).nullable().optional(),
  studentsSelected: z.coerce.number().int().min(0).nullable().optional(),
  offersIssued: z.coerce.number().int().min(0).nullable().optional(),
  studentsPlaced: z.coerce.number().int().min(0).nullable().optional(),
  selectionProcessSummary: z.string().trim().max(1200).optional().default(''),
  eligibility: z
    .object({
      minCgpa: z.coerce.number().min(0).max(10).nullable().optional(),
      maxBacklogs: z.coerce.number().int().min(0).nullable().optional(),
      backlogPolicy: z.string().trim().max(240).optional().default(''),
      graduationYears: z.array(z.coerce.number().int()).optional().default([]),
      requiredSkills: z.array(z.string().trim()).optional().default([]),
      otherConditions: z.string().trim().max(600).optional().default(''),
    })
    .optional(),
  roles: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(160),
        category: z.string().trim().default('Engineering'),
        workMode: z.enum(['onsite', 'hybrid', 'remote', 'unspecified']).default('unspecified'),
        locations: z.array(z.string().trim()).optional().default([]),
        offersForRole: z.coerce.number().int().min(0).nullable().optional(),
        packageDetails: packageSchema,
      })
    )
    .optional()
    .default([]),
  packageSummary: packageSchema,
  rounds: z
    .array(
      z.object({
        order: z.coerce.number().int().min(1),
        name: z.string().trim().min(2).max(160),
        roundType: z
          .enum([
            'online_assessment',
            'coding_assessment',
            'aptitude',
            'group_discussion',
            'technical_interview',
            'managerial_interview',
            'hr_interview',
            'case_study',
            'other',
          ])
          .default('other'),
        durationMinutes: z.coerce.number().int().min(1).nullable().optional(),
        mode: z.enum(['online', 'offline', 'hybrid', 'unspecified']).default('unspecified'),
        description: z.string().trim().max(600).optional().default(''),
        eliminationRound: z.boolean().nullable().optional(),
      })
    )
    .optional()
    .default([]),
  sourceDocumentId: z.string().trim().optional().nullable(),
  sourceName: z.string().trim().min(2).max(240),
  sourceUrl: z.string().trim().max(600).optional().default(''),
  sourcePublicationDate: z.string().optional().nullable(),
  dataClassification: z.enum(PLACEMENT_DATA_CLASSIFICATIONS).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('PENDING'),
  verificationNotes: z.string().trim().max(1000).optional().default(''),
});

const placementRecordPatchSchema = placementRecordSchema.omit({ companyId: true }).partial();

const verifyRecordSchema = z.object({
  verificationStatus: z.enum(VERIFICATION_STATUSES),
  verificationNotes: z.string().trim().max(1000).optional().default(''),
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
    const cid = req.collegeId;
    const now = new Date();
    const [
      collegeDoc,
      studentsCount,
      alumniCount,
      incomingInterestedCount,
      activeDrivesCount,
      applicationsCount,
      pendingExperiencesCount,
      approvedExperiencesCount,
      companiesCount,
      questionsCount,
      placementRecordsCount,
      verifiedPlacementsCount,
      pendingPlacementsCount,
      rejectedPlacementsCount,
      recruitingCompanyIds,
      upcomingAssessmentsCount,
      recentAuditRaw,
    ] = await Promise.all([
      cid ? College.findById(cid).select('name code placementStatsByYear').lean() : Promise.resolve(null),
      User.countDocuments({ ...req.collegeFilter, role: 'student' }),
      User.countDocuments({ ...req.collegeFilter, role: 'alumni' }),
      cid
        ? User.countDocuments({ role: 'incoming_student', interestedCollegeIds: cid, isActive: true })
        : Promise.resolve(0),
      PlacementDrive.countDocuments({ ...req.collegeFilter, status: { $in: ['open', 'upcoming'] } }),
      Application.countDocuments({ ...req.collegeFilter }),
      InterviewExperience.countDocuments({ ...req.collegeFilter, verificationStatus: 'pending' }),
      InterviewExperience.countDocuments({ ...req.collegeFilter, verificationStatus: 'approved' }),
      Company.countDocuments({ ...req.collegeFilter }),
      Question.countDocuments({ ...req.collegeFilter }),
      PlacementRecord.countDocuments({ ...req.collegeFilter, isSample: { $ne: true } }),
      PlacementRecord.countDocuments({
        ...req.collegeFilter,
        isSample: { $ne: true },
        verificationStatus: 'VERIFIED',
      }),
      PlacementRecord.countDocuments({
        ...req.collegeFilter,
        isSample: { $ne: true },
        verificationStatus: 'PENDING',
      }),
      PlacementRecord.countDocuments({
        ...req.collegeFilter,
        isSample: { $ne: true },
        verificationStatus: 'REJECTED',
      }),
      PlacementRecord.distinct('companyId', { ...req.collegeFilter, isSample: { $ne: true } }),
      CollegeAssessment.countDocuments({
        ...req.collegeFilter,
        scope: 'college',
        isPublished: true,
        $or: [{ scheduledAt: { $gte: now } }, { dueAt: { $gte: now } }, { scheduledAt: null }],
      }),
      AuditLog.find({ ...req.collegeFilter })
        .populate('actorId', 'name role')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    const latestStat =
      Array.isArray(collegeDoc?.placementStatsByYear) && collegeDoc.placementStatsByYear.length
        ? [...collegeDoc.placementStatsByYear].sort((a, b) => b.year - a.year)[0]
        : null;

    let totalStudentsPlaced = latestStat?.studentsPlaced ?? null;
    if (totalStudentsPlaced === null) {
      const placedAgg = await PlacementRecord.aggregate([
        {
          $match: {
            ...(cid ? { collegeId: cid } : {}),
            isSample: { $ne: true },
            verificationStatus: 'VERIFIED',
            studentsPlaced: { $ne: null },
          },
        },
        { $group: { _id: null, sum: { $sum: '$studentsPlaced' } } },
      ]);
      if (placedAgg[0]?.sum > 0) totalStudentsPlaced = placedAgg[0].sum;
    }

    res.json({
      success: true,
      data: {
        totalRegisteredStudents: studentsCount + alumniCount,
        studentsCount,
        currentStudentsCount: studentsCount,
        alumniCount,
        incomingInterestedCount,
        activeDrivesCount,
        applicationsCount,
        pendingExperiencesCount,
        approvedExperiencesCount,
        companiesCount,
        recruitingCompaniesCount: recruitingCompanyIds.length,
        questionsCount,
        placementRecordsCount,
        verifiedPlacementsCount,
        pendingPlacementsCount,
        rejectedPlacementsCount,
        totalStudentsPlaced,
        upcomingAssessmentsCount,
        recentActivity: recentAuditRaw.map((a) => ({
          id: a._id.toString(),
          action: a.action,
          resourceType: a.resourceType,
          outcome: a.outcome || 'success',
          actorName: a.actorId?.name || a.actorRole || 'Officer',
          actorRole: a.actorId?.role || a.actorRole || '',
          createdAt: a.createdAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/analytics', async (req, res, next) => {
  try {
    const cid = req.collegeId;
    const matchCollege = cid ? { collegeId: cid } : {};

    const [
      activeUsers,
      totalUsers,
      experiencesCount,
      approvedExperiences,
      popularCompanies,
      stageCounts,
      regTrendRaw,
      deptDistRaw,
      verificationBreakdownRaw,
      companyRecruitRaw,
      collegeDoc,
    ] = await Promise.all([
      User.countDocuments({ ...req.collegeFilter, isActive: true }),
      User.countDocuments({ ...req.collegeFilter }),
      InterviewExperience.countDocuments({ ...req.collegeFilter }),
      InterviewExperience.countDocuments({ ...req.collegeFilter, verificationStatus: 'approved' }),
      Application.aggregate([
        { $match: matchCollege },
        { $group: { _id: '$companyName', applications: { $sum: 1 } } },
        { $sort: { applications: -1 } },
        { $limit: 6 },
      ]),
      Application.aggregate([
        { $match: matchCollege },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { ...matchCollege, role: { $in: ['student', 'alumni'] } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            students: { $sum: { $cond: [{ $eq: ['$role', 'student'] }, 1, 0] } },
            alumni: { $sum: { $cond: [{ $eq: ['$role', 'alumni'] }, 1, 0] } },
            total: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 12 },
      ]),
      User.aggregate([
        { $match: { ...matchCollege, role: 'student', isActive: true } },
        {
          $group: {
            _id: { $ifNull: ['$department', 'Unspecified'] },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      PlacementRecord.aggregate([
        { $match: { ...matchCollege, isSample: { $ne: true } } },
        { $group: { _id: '$verificationStatus', count: { $sum: 1 } } },
      ]),
      PlacementRecord.aggregate([
        { $match: { ...matchCollege, isSample: { $ne: true } } },
        {
          $group: {
            _id: '$recruitmentYear',
            companies: { $addToSet: '$companyId' },
            recordsCount: { $sum: 1 },
            placedSum: { $sum: { $ifNull: ['$studentsPlaced', 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      cid ? College.findById(cid).select('placementStatsByYear').lean() : Promise.resolve(null),
    ]);

    const companySectorAgg = await PlacementRecord.aggregate([
      { $match: { ...matchCollege, isSample: { $ne: true } } },
      {
        $lookup: {
          from: 'companies',
          localField: 'companyId',
          foreignField: '_id',
          as: 'company',
        },
      },
      { $unwind: { path: '$company', preserveNullAndEmptyArrays: false } },
      {
        $group: {
          _id: { $ifNull: ['$company.primaryCategory', '$company.industry'] },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]);

    const yearlyMap = new Map();
    for (const st of collegeDoc?.placementStatsByYear || []) {
      yearlyMap.set(st.year, {
        year: st.year,
        academicYear: st.academicYear || `${st.year - 1}-${st.year}`,
        studentsPlaced: st.studentsPlaced ?? 0,
        companiesCount: st.participatingCompanies ?? 0,
        averagePackageLpa: st.averagePackageLpa ?? null,
      });
    }
    for (const row of companyRecruitRaw) {
      const prev = yearlyMap.get(row._id) || {
        year: row._id,
        academicYear: `${row._id - 1}-${row._id}`,
        studentsPlaced: row.placedSum || 0,
        companiesCount: row.companies.length,
        averagePackageLpa: null,
      };
      if (!prev.companiesCount) prev.companiesCount = row.companies.length;
      yearlyMap.set(row._id, prev);
    }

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
        registrationTrends: regTrendRaw.map((r) => ({
          month: r._id,
          students: r.students,
          alumni: r.alumni,
          total: r.total,
        })),
        departmentDistribution: deptDistRaw.map((d) => ({
          department: d._id || 'Unspecified',
          count: d.count,
        })),
        yearlyPlacements: Array.from(yearlyMap.values()).sort((a, b) => a.year - b.year),
        companyDistribution: companySectorAgg.map((c) => ({
          industry: c._id || 'Technology',
          count: c.count,
        })),
        verificationBreakdown: verificationBreakdownRaw.map((v) => ({
          status: v._id || 'PENDING',
          count: v.count,
        })),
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

// CRUD: Companies (College Admins must select global catalog entries and may not duplicate global companies)
router.post('/companies', validate({ body: companySchema }), async (req, res, next) => {
  try {
    const globalMatch = await findMatchingGlobalCompany({
      name: req.body.name,
      domain: req.body.domain || req.body.website,
    });
    if (globalMatch) {
      throw Errors.conflict(
        `"${globalMatch.name}" already exists in the global ASCENDRA Company Directory. Please select it from the company catalog instead of creating a duplicate.`
      );
    }

    const company = await Company.create({
      collegeId: req.collegeId,
      ...req.body,
      isGlobalCatalog: false,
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
    const company = await Company.findOne({
      _id: req.body.companyId,
      $or: [{ isGlobalCatalog: true }, { ...req.collegeFilter }],
    });
    if (!company) throw Errors.notFound('Company not found.');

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

// College-Wise Verified Placement Records & Official Sources
router.get('/source-documents', async (req, res, next) => {
  try {
    const docs = await SourceDocument.find({ ...req.collegeFilter })
      .sort({ academicYear: -1, createdAt: -1 })
      .lean();
    res.json({ success: true, data: docs.map((d) => ({ ...d, id: d._id.toString() })) });
  } catch (err) {
    next(err);
  }
});

router.post('/source-documents', validate({ body: sourceDocSchema }), async (req, res, next) => {
  try {
    const doc = await SourceDocument.create({
      collegeId: req.collegeId,
      title: req.body.title,
      documentType: req.body.documentType,
      sourceUrl: req.body.sourceUrl,
      publicationDate: req.body.publicationDate ? new Date(req.body.publicationDate) : null,
      academicYear: req.body.academicYear,
      publisher: req.body.publisher || '',
      verificationStatus: req.body.verificationStatus,
      lastVerifiedAt: req.body.verificationStatus === 'VERIFIED' ? new Date() : null,
      verifiedBy: req.body.verificationStatus === 'VERIFIED' ? req.user._id : null,
      notes: req.body.notes || '',
    });

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'SOURCE_DOCUMENT_CREATED',
      resourceType: 'SourceDocument',
      resourceId: doc._id,
      req,
    });

    res.status(201).json({ success: true, data: { ...doc.toObject(), id: doc._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.get('/placement-records', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 50);
    const filter = { ...req.collegeFilter };
    if (req.query.status && req.query.status !== 'all') {
      filter.verificationStatus = req.query.status;
    }
    if (req.query.year && req.query.year !== 'all') {
      filter.recruitmentYear = Number(req.query.year);
    }

    const [items, total] = await Promise.all([
      PlacementRecord.find(filter)
        .populate('companyId', 'name slug domain primaryCategory industry website')
        .populate('sourceDocumentId', 'title sourceUrl verificationStatus academicYear')
        .sort({ recruitmentYear: -1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PlacementRecord.countDocuments(filter),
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

router.post('/placement-records', validate({ body: placementRecordSchema }), async (req, res, next) => {
  try {
    const company = await Company.findOne({
      _id: req.body.companyId,
      $or: [{ isGlobalCatalog: true }, { ...req.collegeFilter }],
    });
    if (!company) {
      throw Errors.notFound('Company not found in directory or your college.');
    }

    const duplicate = await PlacementRecord.findOne({
      collegeId: req.collegeId,
      companyId: company._id,
      recruitmentYear: req.body.recruitmentYear,
    });
    if (duplicate) {
      throw Errors.conflict(
        `A placement record for ${company.name} in ${req.body.recruitmentYear} already exists for your college.`
      );
    }

    let sourceDocId = req.body.sourceDocumentId || null;
    if (sourceDocId) {
      const sd = await SourceDocument.findOne({ _id: sourceDocId, ...req.collegeFilter });
      if (!sd) throw Errors.notFound('Referenced source document not found in your college.');
    } else {
      const autoDoc = await SourceDocument.create({
        collegeId: req.collegeId,
        title: req.body.sourceName,
        documentType: 'placement_cell_submission',
        sourceUrl: req.body.sourceUrl,
        academicYear: req.body.academicYear,
        publicationDate: req.body.sourcePublicationDate
          ? new Date(req.body.sourcePublicationDate)
          : null,
        verificationStatus: req.body.verificationStatus,
        lastVerifiedAt: req.body.verificationStatus === 'VERIFIED' ? new Date() : null,
        verifiedBy: req.body.verificationStatus === 'VERIFIED' ? req.user._id : null,
      });
      sourceDocId = autoDoc._id;
    }

    const isVerified = req.body.verificationStatus === 'VERIFIED';
    const record = await PlacementRecord.create({
      collegeId: req.collegeId,
      companyId: company._id,
      recruitmentYear: req.body.recruitmentYear,
      academicYear: req.body.academicYear,
      recruitmentType: req.body.recruitmentType || 'on_campus',
      employmentType: req.body.employmentType || 'Full Time',
      jobDescription: req.body.jobDescription || '',
      jobLocations: req.body.jobLocations || [],
      department: req.body.department || '',
      eligibleDegrees: req.body.eligibleDegrees || [],
      eligibleDepartments:
        req.body.eligibleDepartments?.length ? req.body.eligibleDepartments : req.body.eligibleBranches || [],
      recruiterListed: req.body.recruiterListed,
      campusDriveConfirmed: req.body.campusDriveConfirmed,
      eligibleBranches:
        req.body.eligibleBranches?.length ? req.body.eligibleBranches : req.body.eligibleDepartments || [],
      studentsEligible: req.body.studentsEligible ?? null,
      studentsRegistered: req.body.studentsRegistered ?? null,
      studentsAppeared: req.body.studentsAppeared ?? null,
      studentsShortlisted: req.body.studentsShortlisted ?? null,
      studentsSelected: req.body.studentsSelected ?? null,
      offersIssued: req.body.offersIssued ?? null,
      studentsPlaced: req.body.studentsPlaced ?? null,
      selectionProcessSummary: req.body.selectionProcessSummary || '',
      eligibility: req.body.eligibility || {},
      roles: req.body.roles || [],
      packageSummary: req.body.packageSummary || { compensationType: 'unspecified' },
      rounds: (req.body.rounds || []).sort((a, b) => a.order - b.order),
      sourceDocumentId: sourceDocId,
      sourceName: req.body.sourceName,
      sourceUrl: req.body.sourceUrl || '',
      sourcePublicationDate: req.body.sourcePublicationDate
        ? new Date(req.body.sourcePublicationDate)
        : null,
      dataClassification:
        req.body.dataClassification || (isVerified ? 'officially_verified' : 'source_imported'),
      verificationStatus: req.body.verificationStatus,
      lastVerifiedAt: isVerified ? new Date() : null,
      submittedBy: req.user._id,
      verifiedBy: isVerified ? req.user._id : null,
      verificationNotes: req.body.verificationNotes || '',
      isSample: false,
    });

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PLACEMENT_RECORD_CREATED',
      resourceType: 'PlacementRecord',
      resourceId: record._id,
      metadata: {
        company: company.name,
        year: record.recruitmentYear,
        verificationStatus: record.verificationStatus,
      },
      req,
    });

    res.status(201).json({ success: true, data: { ...record.toObject(), id: record._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/placement-records/:id/verify',
  validate({ body: verifyRecordSchema }),
  async (req, res, next) => {
    try {
      const updated = await PlacementRecord.findOneAndUpdate(
        { _id: req.params.id, ...req.collegeFilter },
        {
          $set: {
            verificationStatus: req.body.verificationStatus,
            verificationNotes: req.body.verificationNotes || '',
            lastVerifiedAt: req.body.verificationStatus === 'VERIFIED' ? new Date() : null,
            verifiedBy: req.body.verificationStatus === 'VERIFIED' ? req.user._id : null,
          },
        },
        { new: true }
      );
      if (!updated) throw Errors.notFound('Placement record not found in your college.');

      await recordAudit({
        collegeId: req.collegeId,
        actorId: req.user._id,
        actorRole: req.user.role,
        action: `PLACEMENT_RECORD_${req.body.verificationStatus}`,
        resourceType: 'PlacementRecord',
        resourceId: updated._id,
        req,
      });

      res.json({ success: true, data: { ...updated.toObject(), id: updated._id.toString() } });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/placement-records/:id', async (req, res, next) => {
  try {
    const deleted = await PlacementRecord.findOneAndDelete({
      _id: req.params.id,
      ...req.collegeFilter,
    });
    if (!deleted) throw Errors.notFound('Placement record not found in your college.');

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PLACEMENT_RECORD_DELETED',
      resourceType: 'PlacementRecord',
      resourceId: req.params.id,
      req,
    });

    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Phase 3 College Admin REST aliases & Upload/Extraction/Confirmation workflow (strictly college-isolated)
router.get('/placements', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 60);
    const filter = { ...req.collegeFilter, isSample: { $ne: true } };
    if (req.query.status && req.query.status !== 'all') {
      filter.verificationStatus = req.query.status;
    }
    if (req.query.year && req.query.year !== 'all') {
      filter.recruitmentYear = Number(req.query.year);
    }

    const [items, total, pendingCount, verifiedCount] = await Promise.all([
      PlacementRecord.find(filter)
        .populate('companyId', 'name slug domain primaryCategory industry website logoUrl')
        .populate(
          'sourceDocumentId',
          'title sourceUrl verificationStatus academicYear documentType originalFileName fileStoragePath'
        )
        .sort({ recruitmentYear: -1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PlacementRecord.countDocuments(filter),
      PlacementRecord.countDocuments({ ...req.collegeFilter, isSample: { $ne: true }, verificationStatus: 'PENDING' }),
      PlacementRecord.countDocuments({ ...req.collegeFilter, isSample: { $ne: true }, verificationStatus: 'VERIFIED' }),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map(serializePlacementRecord),
        summary: { total, pendingCount, verifiedCount },
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/placements', validate({ body: placementRecordSchema }), async (req, res, next) => {
  try {
    const company = await Company.findOne({
      _id: req.body.companyId,
      $or: [{ isGlobalCatalog: true }, { ...req.collegeFilter }],
    });
    if (!company) {
      throw Errors.notFound('Company not found in global catalog or your college.');
    }

    const duplicate = await PlacementRecord.findOne({
      collegeId: req.collegeId,
      companyId: company._id,
      recruitmentYear: req.body.recruitmentYear,
    });
    if (duplicate) {
      throw Errors.conflict(
        `A placement record for ${company.name} in ${req.body.recruitmentYear} already exists for your college.`
      );
    }

    let sourceDocId = req.body.sourceDocumentId || null;
    if (sourceDocId) {
      const sd = await SourceDocument.findOne({ _id: sourceDocId, ...req.collegeFilter });
      if (!sd) throw Errors.notFound('Referenced source document not found in your college.');
    } else {
      const autoDoc = await SourceDocument.create({
        collegeId: req.collegeId,
        title: req.body.sourceName,
        documentType: 'placement_cell_submission',
        sourceUrl: req.body.sourceUrl || '',
        academicYear: req.body.academicYear,
        publicationDate: req.body.sourcePublicationDate
          ? new Date(req.body.sourcePublicationDate)
          : null,
        uploadedBy: req.user._id,
        verificationStatus: req.body.verificationStatus,
        lastVerifiedAt: req.body.verificationStatus === 'VERIFIED' ? new Date() : null,
        verifiedBy: req.body.verificationStatus === 'VERIFIED' ? req.user._id : null,
      });
      sourceDocId = autoDoc._id;
    }

    const isVerified = req.body.verificationStatus === 'VERIFIED';
    const record = await PlacementRecord.create({
      collegeId: req.collegeId,
      companyId: company._id,
      recruitmentYear: req.body.recruitmentYear,
      academicYear: req.body.academicYear,
      recruitmentType: req.body.recruitmentType || 'on_campus',
      employmentType: req.body.employmentType || 'Full Time',
      jobDescription: req.body.jobDescription || '',
      jobLocations: req.body.jobLocations || [],
      department: req.body.department || '',
      eligibleDegrees: req.body.eligibleDegrees || [],
      eligibleDepartments:
        req.body.eligibleDepartments?.length ? req.body.eligibleDepartments : req.body.eligibleBranches || [],
      eligibleBranches:
        req.body.eligibleBranches?.length ? req.body.eligibleBranches : req.body.eligibleDepartments || [],
      recruiterListed: req.body.recruiterListed,
      campusDriveConfirmed: req.body.campusDriveConfirmed,
      studentsEligible: req.body.studentsEligible ?? null,
      studentsRegistered: req.body.studentsRegistered ?? null,
      studentsAppeared: req.body.studentsAppeared ?? null,
      studentsShortlisted: req.body.studentsShortlisted ?? null,
      studentsSelected: req.body.studentsSelected ?? null,
      offersIssued: req.body.offersIssued ?? null,
      studentsPlaced: req.body.studentsPlaced ?? null,
      selectionProcessSummary: req.body.selectionProcessSummary || '',
      eligibility: req.body.eligibility || {},
      roles: req.body.roles || [],
      packageSummary: req.body.packageSummary || { compensationType: 'unspecified' },
      rounds: (req.body.rounds || []).sort((a, b) => a.order - b.order),
      sourceDocumentId: sourceDocId,
      sourceName: req.body.sourceName,
      sourceUrl: req.body.sourceUrl || '',
      sourcePublicationDate: req.body.sourcePublicationDate
        ? new Date(req.body.sourcePublicationDate)
        : null,
      dataClassification:
        req.body.dataClassification || (isVerified ? 'officially_verified' : 'source_imported'),
      verificationStatus: req.body.verificationStatus,
      lastVerifiedAt: isVerified ? new Date() : null,
      submittedBy: req.user._id,
      verifiedBy: isVerified ? req.user._id : null,
      verificationNotes: req.body.verificationNotes || '',
      isSample: false,
    });

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PLACEMENT_RECORD_CREATED',
      resourceType: 'PlacementRecord',
      resourceId: record._id,
      metadata: { company: company.name, year: record.recruitmentYear, status: record.verificationStatus },
      req,
    });

    if (!isVerified) {
      await notifySuperAdmins({
        collegeId: req.collegeId,
        title: `Placement Verification Request: ${company.name}`,
        message: `${req.user.name} submitted a ${record.academicYear} placement record awaiting Super Admin verification.`,
        type: 'info',
        link: '/superadmin/colleges?tab=placements',
      });
    }

    const populated = await PlacementRecord.findById(record._id)
      .populate('companyId', 'name slug domain primaryCategory industry website logoUrl')
      .populate('sourceDocumentId', 'title sourceUrl verificationStatus academicYear documentType originalFileName fileStoragePath')
      .lean();
    res.status(201).json({ success: true, data: serializePlacementRecord(populated) });
  } catch (err) {
    next(err);
  }
});

router.patch('/placements/:id', validate({ body: placementRecordPatchSchema }), async (req, res, next) => {
  try {
    const existing = await PlacementRecord.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!existing) {
      throw Errors.notFound('Placement record not found in your college.');
    }

    const previousSnapshot = buildRevisionSnapshot(existing);
    const updatableFields = [
      'recruitmentYear',
      'academicYear',
      'recruitmentType',
      'employmentType',
      'jobDescription',
      'jobLocations',
      'department',
      'eligibleDegrees',
      'eligibleDepartments',
      'eligibleBranches',
      'recruiterListed',
      'campusDriveConfirmed',
      'studentsEligible',
      'studentsRegistered',
      'studentsAppeared',
      'studentsShortlisted',
      'studentsSelected',
      'offersIssued',
      'studentsPlaced',
      'selectionProcessSummary',
      'eligibility',
      'roles',
      'packageSummary',
      'rounds',
      'sourceName',
      'sourceUrl',
      'verificationStatus',
      'verificationNotes',
      'dataClassification',
    ];

    for (const field of updatableFields) {
      if (req.body[field] !== undefined) {
        existing[field] = req.body[field];
      }
    }
    if (req.body.verificationStatus === 'VERIFIED') {
      existing.lastVerifiedAt = new Date();
      existing.verifiedBy = req.user._id;
      if (!req.body.dataClassification) {
        existing.dataClassification = 'officially_verified';
      }
    }

    existing.revisionHistory.push({
      updatedAt: new Date(),
      updatedBy: req.user._id,
      actorRole: req.user.role,
      summary: req.body.verificationNotes || 'Updated by authorized college administrator',
      previousSnapshot,
    });
    await existing.save();

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PLACEMENT_RECORD_UPDATED',
      resourceType: 'PlacementRecord',
      resourceId: existing._id,
      metadata: { year: existing.recruitmentYear, verificationStatus: existing.verificationStatus },
      req,
    });

    const populated = await PlacementRecord.findById(existing._id)
      .populate('companyId', 'name slug domain primaryCategory industry website logoUrl')
      .populate('sourceDocumentId', 'title sourceUrl verificationStatus academicYear documentType originalFileName fileStoragePath')
      .lean();
    res.json({ success: true, data: serializePlacementRecord(populated) });
  } catch (err) {
    next(err);
  }
});

router.post('/placements/:id/evidence', evidenceUpload.single('file'), async (req, res, next) => {
  try {
    const existing = await PlacementRecord.findOne({ _id: req.params.id, ...req.collegeFilter });
    if (!existing) {
      throw Errors.notFound('Placement record not found in your college.');
    }
    if (!req.file && !req.body?.sourceUrl) {
      throw Errors.badRequest('Upload a PDF/XLSX/CSV evidence file or provide an official source URL.');
    }

    let fileMeta = {};
    if (req.file) {
      fileMeta = await saveEvidenceDocumentFile(req.file, req.collegeId);
    }

    const doc = await SourceDocument.create({
      collegeId: req.collegeId,
      title:
        String(req.body?.title || '').trim() ||
        existing.sourceName ||
        `Placement Evidence (${existing.academicYear})`,
      documentType: req.body?.documentType || 'official_placement_portal',
      sourceUrl: String(req.body?.sourceUrl || existing.sourceUrl || '').trim(),
      academicYear: existing.academicYear,
      publisher: String(req.body?.publisher || 'College Placement Cell').trim(),
      uploadedBy: req.user._id,
      verificationStatus: existing.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING',
      lastVerifiedAt: existing.verificationStatus === 'VERIFIED' ? new Date() : null,
      verifiedBy: existing.verificationStatus === 'VERIFIED' ? req.user._id : null,
      notes: String(req.body?.notes || '').trim(),
      ...fileMeta,
    });

    const previousSnapshot = buildRevisionSnapshot(existing);
    existing.sourceDocumentId = doc._id;
    if (doc.sourceUrl) existing.sourceUrl = doc.sourceUrl;
    if (doc.title) existing.sourceName = doc.title;
    existing.revisionHistory.push({
      updatedAt: new Date(),
      updatedBy: req.user._id,
      actorRole: req.user.role,
      summary: `Attached evidence document (${doc.originalFileName || doc.sourceUrl})`,
      previousSnapshot,
    });
    await existing.save();

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PLACEMENT_EVIDENCE_ATTACHED',
      resourceType: 'PlacementRecord',
      resourceId: existing._id,
      metadata: { sourceDocumentId: doc._id.toString(), originalFileName: doc.originalFileName || '' },
      req,
    });

    res.status(201).json({
      success: true,
      data: {
        recordId: existing._id.toString(),
        sourceDocument: { ...doc.toObject(), id: doc._id.toString() },
      },
    });
  } catch (err) {
    next(err);
  }
});

// Upload official placement report (PDF, XLSX, CSV), extract candidates without auto-publishing
router.post('/placement-reports/upload', evidenceUpload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw Errors.badRequest('Please upload a PDF, XLSX, or CSV placement report file.');
    }

    const fileMeta = await saveEvidenceDocumentFile(req.file, req.collegeId);
    const extracted = await extractPlacementReportData({
      buffer: req.file.buffer,
      ext: fileMeta.fileExtension,
      originalName: fileMeta.originalFileName,
      academicYearHint: String(req.body?.academicYear || ''),
    });

    const doc = await SourceDocument.create({
      collegeId: req.collegeId,
      title:
        String(req.body?.title || '').trim() ||
        fileMeta.originalFileName ||
        'Official Placement Report Upload',
      documentType: req.body?.documentType || 'annual_placement_report',
      sourceUrl: String(req.body?.sourceUrl || '').trim(),
      academicYear:
        String(req.body?.academicYear || '').trim() || extracted.detectedAcademicYear || '',
      publisher: String(req.body?.publisher || 'College Placement Cell').trim(),
      uploadedBy: req.user._id,
      verificationStatus: 'PENDING',
      extractionStatus: extracted.extractionStatus,
      extractedTextPreview: extracted.extractedTextPreview,
      extractedSummary: {
        detectedAcademicYear: extracted.detectedAcademicYear,
        detectedRecruitmentYear: extracted.detectedRecruitmentYear,
        extractedCompanies: extracted.extractedCompanies,
        extractedDepartments: extracted.extractedDepartments,
        extractionWarnings: extracted.extractionWarnings,
      },
      notes: String(req.body?.notes || '').trim(),
      ...fileMeta,
    });

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PLACEMENT_REPORT_UPLOADED',
      resourceType: 'SourceDocument',
      resourceId: doc._id,
      metadata: {
        fileName: doc.originalFileName,
        extractedCompaniesCount: extracted.extractedCompanies.length,
        extractedDepartmentsCount: extracted.extractedDepartments.length,
      },
      req,
    });

    res.status(201).json({
      success: true,
      data: {
        ...doc.toObject(),
        id: doc._id.toString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Explicit administrator review & confirmation before creating/updating official placement records
const publishExtractedSchema = z.object({
  academicYear: z.string().trim().min(4).max(20),
  recruitmentYear: z.coerce.number().int().min(2000).max(2035),
  markAsVerified: z.boolean().default(false),
  companyRows: z
    .array(
      z.object({
        matchedCompanyId: z.string().trim().min(1),
        recruitmentType: z.enum(RECRUITMENT_TYPES).optional().default('on_campus'),
        roleTitle: z.string().trim().max(160).optional().default(''),
        department: z.string().trim().max(140).optional().default(''),
        eligibleBranches: z.array(z.string().trim()).optional().default([]),
        studentsEligible: z.coerce.number().int().min(0).nullable().optional(),
        studentsAppeared: z.coerce.number().int().min(0).nullable().optional(),
        studentsSelected: z.coerce.number().int().min(0).nullable().optional(),
        offersIssued: z.coerce.number().int().min(0).nullable().optional(),
        studentsPlaced: z.coerce.number().int().min(0).nullable().optional(),
        minCgpa: z.coerce.number().min(0).max(10).nullable().optional(),
        minPackageLpa: z.coerce.number().min(0).nullable().optional(),
        maxPackageLpa: z.coerce.number().min(0).nullable().optional(),
        internshipStipendMonthly: z.coerce.number().min(0).nullable().optional(),
        compensationType: z
          .enum(['annual_ctc', 'monthly_salary', 'monthly_stipend', 'mixed', 'unspecified'])
          .optional()
          .default('unspecified'),
      })
    )
    .optional()
    .default([]),
  departmentRows: z
    .array(
      z.object({
        department: z.string().trim().min(2).max(120),
        degree: z.string().trim().max(60).optional().default(''),
        eligibleStudents: z.coerce.number().int().min(0).nullable().optional(),
        studentsPlaced: z.coerce.number().int().min(0).nullable().optional(),
        totalOffers: z.coerce.number().int().min(0).nullable().optional(),
        placementPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
        highestPackageLpa: z.coerce.number().min(0).nullable().optional(),
        averagePackageLpa: z.coerce.number().min(0).nullable().optional(),
        medianPackageLpa: z.coerce.number().min(0).nullable().optional(),
        recruitingCompaniesCount: z.coerce.number().int().min(0).nullable().optional(),
      })
    )
    .optional()
    .default([]),
});

router.post(
  '/placement-reports/:docId/publish',
  validate({ body: publishExtractedSchema }),
  async (req, res, next) => {
    try {
      const doc = await SourceDocument.findOne({ _id: req.params.docId, ...req.collegeFilter });
      if (!doc) {
        throw Errors.notFound('Uploaded placement report not found in your college.');
      }

      const canVerifyDirectly = Boolean(req.body.markAsVerified);
      const recordStatus = canVerifyDirectly ? 'VERIFIED' : 'PENDING';
      const classification = canVerifyDirectly ? 'officially_verified' : 'source_imported';
      let createdOrUpdatedCount = 0;

      for (const row of req.body.companyRows) {
        const company = await Company.findOne({
          _id: row.matchedCompanyId,
          $or: [{ isGlobalCatalog: true }, { ...req.collegeFilter }],
        });
        if (!company) continue;

        const pkgSummary = {
          compensationType: row.compensationType || 'unspecified',
          packagePeriod:
            row.compensationType === 'monthly_stipend'
              ? 'monthly'
              : row.maxPackageLpa || row.minPackageLpa
                ? 'annual'
                : 'unspecified',
          minCtc: row.minPackageLpa ?? null,
          maxCtc: row.maxPackageLpa ?? null,
          internshipStipend: row.internshipStipendMonthly ?? null,
        };

        const existing = await PlacementRecord.findOne({
          collegeId: req.collegeId,
          companyId: company._id,
          recruitmentYear: req.body.recruitmentYear,
        });

        if (existing) {
          const snapshot = buildRevisionSnapshot(existing);
          existing.revisionHistory.push({
            updatedAt: new Date(),
            updatedBy: req.user._id,
            actorRole: req.user.role,
            summary: `Updated from confirmed report: ${doc.title}`,
            previousSnapshot: snapshot,
          });
          existing.academicYear = req.body.academicYear;
          existing.recruitmentType = row.recruitmentType || existing.recruitmentType;
          if (row.department) existing.department = row.department;
          if (row.eligibleBranches?.length) {
            existing.eligibleBranches = row.eligibleBranches;
            existing.eligibleDepartments = row.eligibleBranches;
          }
          if (row.studentsEligible != null) existing.studentsEligible = row.studentsEligible;
          if (row.studentsAppeared != null) existing.studentsAppeared = row.studentsAppeared;
          if (row.studentsSelected != null) existing.studentsSelected = row.studentsSelected;
          if (row.offersIssued != null) existing.offersIssued = row.offersIssued;
          if (row.studentsPlaced != null) existing.studentsPlaced = row.studentsPlaced;
          if (row.minCgpa != null) existing.eligibility.minCgpa = row.minCgpa;
          if (row.roleTitle) {
            existing.roles = [{ title: row.roleTitle, packageDetails: pkgSummary }];
          }
          existing.packageSummary = pkgSummary;
          existing.sourceDocumentId = doc._id;
          existing.sourceName = doc.title;
          if (doc.sourceUrl) existing.sourceUrl = doc.sourceUrl;
          existing.verificationStatus = recordStatus;
          existing.dataClassification = classification;
          if (canVerifyDirectly) {
            existing.lastVerifiedAt = new Date();
            existing.verifiedBy = req.user._id;
          }
          await existing.save();
        } else {
          await PlacementRecord.create({
            collegeId: req.collegeId,
            companyId: company._id,
            recruitmentYear: req.body.recruitmentYear,
            academicYear: req.body.academicYear,
            recruitmentType: row.recruitmentType || 'on_campus',
            department: row.department || '',
            eligibleBranches: row.eligibleBranches || [],
            eligibleDepartments: row.eligibleBranches || [],
            recruiterListed: true,
            campusDriveConfirmed: true,
            studentsEligible: row.studentsEligible ?? null,
            studentsAppeared: row.studentsAppeared ?? null,
            studentsSelected: row.studentsSelected ?? null,
            offersIssued: row.offersIssued ?? null,
            studentsPlaced: row.studentsPlaced ?? null,
            eligibility: { minCgpa: row.minCgpa ?? null },
            roles: row.roleTitle ? [{ title: row.roleTitle, packageDetails: pkgSummary }] : [],
            packageSummary: pkgSummary,
            sourceDocumentId: doc._id,
            sourceName: doc.title,
            sourceUrl: doc.sourceUrl || '',
            dataClassification: classification,
            verificationStatus: recordStatus,
            lastVerifiedAt: canVerifyDirectly ? new Date() : null,
            submittedBy: req.user._id,
            verifiedBy: canVerifyDirectly ? req.user._id : null,
            isSample: false,
          });
        }
        createdOrUpdatedCount += 1;
      }

      if (req.body.departmentRows.length > 0) {
        const college = await College.findById(req.collegeId);
        if (college) {
          const stats = [...(college.placementStatsByYear || [])];
          const existingIdx = stats.findIndex((s) => s.year === req.body.recruitmentYear);
          const deptMapped = req.body.departmentRows.map((d) => ({
            ...d,
            sourceUrl: doc.sourceUrl || '',
          }));
          if (existingIdx >= 0) {
            stats[existingIdx].departmentStats = deptMapped;
            stats[existingIdx].sourceName = doc.title;
            if (doc.sourceUrl) stats[existingIdx].sourceUrl = doc.sourceUrl;
          } else {
            stats.push({
              academicYear: req.body.academicYear,
              year: req.body.recruitmentYear,
              sourceName: doc.title,
              sourceUrl: doc.sourceUrl || '',
              verificationStatus: recordStatus,
              departmentStats: deptMapped,
            });
          }
          college.placementStatsByYear = stats;
          await college.save();
        }
      }

      doc.extractionStatus = 'published';
      doc.reviewedBy = req.user._id;
      doc.reviewedAt = new Date();
      doc.publishedRecordsCount = createdOrUpdatedCount;
      if (canVerifyDirectly) {
        doc.verificationStatus = 'VERIFIED';
        doc.lastVerifiedAt = new Date();
        doc.verifiedBy = req.user._id;
      }
      await doc.save();

      await recordAudit({
        collegeId: req.collegeId,
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'PLACEMENT_REPORT_PUBLISHED',
        resourceType: 'SourceDocument',
        resourceId: doc._id,
        metadata: {
          recordsCount: createdOrUpdatedCount,
          departmentRowsCount: req.body.departmentRows.length,
          verificationStatus: recordStatus,
        },
        req,
      });

      res.json({
        success: true,
        data: {
          documentId: doc._id.toString(),
          publishedRecordsCount: createdOrUpdatedCount,
          departmentRowsSaved: req.body.departmentRows.length,
          verificationStatus: recordStatus,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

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

// College Profile & Placement Stats Management (strictly scoped to req.collegeId)
router.get('/college-profile', async (req, res, next) => {
  try {
    const college = await College.findById(req.collegeId).lean();
    if (!college) throw Errors.notFound('College not found.');
    res.json({ success: true, data: { ...college, id: college._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.patch('/college-profile', async (req, res, next) => {
  try {
    const allowed = {};
    const fields = [
      'description',
      'website',
      'placementPortalUrl',
      'officialReportsUrl',
      'accreditation',
      'degreesOffered',
      'admissionInfo',
      'placementStatsByYear',
      'programmes',
      'coverImageUrl',
      'settings',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) allowed[f] = req.body[f];
    }

    const updated = await College.findByIdAndUpdate(
      req.collegeId,
      { $set: allowed },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) throw Errors.notFound('College not found.');

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COLLEGE_PROFILE_UPDATED',
      resourceType: 'College',
      resourceId: req.collegeId,
      req,
    });

    res.json({ success: true, data: { ...updated, id: updated._id.toString() } });
  } catch (err) {
    next(err);
  }
});

// Department Management (strictly scoped to req.collegeId)
router.get('/departments', async (req, res, next) => {
  try {
    const departments = await Department.find({ ...req.collegeFilter }).sort({ name: 1 }).lean();
    res.json({
      success: true,
      data: departments.map((d) => ({ ...d, id: d._id.toString() })),
    });
  } catch (err) {
    next(err);
  }
});

const departmentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().max(20).optional().default(''),
  degree: z.string().trim().max(60).optional().default('B.Tech'),
  seats: z.coerce.number().int().min(0).nullable().optional(),
  hodName: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().max(600).optional().default(''),
});

router.post('/departments', validate({ body: departmentSchema }), async (req, res, next) => {
  try {
    const dept = await Department.create({ ...req.body, collegeId: req.collegeId });
    res.status(201).json({ success: true, data: { ...dept.toObject(), id: dept._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.delete('/departments/:id', async (req, res, next) => {
  try {
    const deleted = await Department.findOneAndDelete({
      _id: req.params.id,
      ...req.collegeFilter,
    });
    if (!deleted) throw Errors.notFound('Department not found in your college.');
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// College-Specific Assessments & Mock Test Management
const collegeAssessmentSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(1200).optional().default(''),
  category: z.enum(['technical', 'aptitude', 'coding', 'mixed']).default('technical'),
  allowedDepartments: z.array(z.string().trim()).optional().default([]),
  allowedGraduationYears: z.array(z.coerce.number().int()).optional().default([]),
  scheduledAt: z.string().optional().nullable(),
  dueAt: z.string().optional().nullable(),
  durationMinutes: z.coerce.number().int().min(5).max(240).default(30),
  questions: z
    .array(
      z.object({
        prompt: z.string().trim().min(3),
        type: z.enum(['mcq', 'short', 'coding']).default('mcq'),
        options: z.array(z.string().trim()).default([]),
        correctAnswer: z.string().trim().min(1),
        topic: z.string().trim().default('General'),
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
        marks: z.coerce.number().int().min(1).max(100).default(10),
        explanation: z.string().trim().optional().default(''),
      })
    )
    .min(1),
});

router.get('/assessments', async (req, res, next) => {
  try {
    const items = await CollegeAssessment.find({ ...req.collegeFilter, scope: 'college' })
      .sort({ createdAt: -1 })
      .lean();
    res.json({
      success: true,
      data: items.map((a) => ({ ...a, id: a._id.toString(), questionCount: a.questions?.length || 0 })),
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/assessments',
  validate({ body: collegeAssessmentSchema }),
  async (req, res, next) => {
    try {
      const created = await CollegeAssessment.create({
        collegeId: req.collegeId,
        createdBy: req.user._id,
        scope: 'college',
        title: req.body.title,
        description: req.body.description,
        category: req.body.category,
        allowedDepartments: req.body.allowedDepartments,
        allowedGraduationYears: req.body.allowedGraduationYears,
        scheduledAt: req.body.scheduledAt ? new Date(req.body.scheduledAt) : null,
        dueAt: req.body.dueAt ? new Date(req.body.dueAt) : null,
        durationMinutes: req.body.durationMinutes,
        questions: req.body.questions,
        isPublished: true,
      });

      const studentFilter = { collegeId: req.collegeId, role: 'student', isActive: true };
      if (req.body.allowedDepartments?.length) {
        studentFilter.department = { $in: req.body.allowedDepartments };
      }
      if (req.body.allowedGraduationYears?.length) {
        studentFilter.graduationYear = { $in: req.body.allowedGraduationYears };
      }
      const eligibleStudents = await User.find(studentFilter).select('_id').limit(200).lean();
      if (eligibleStudents.length) {
        await Notification.insertMany(
          eligibleStudents.map((st) => ({
            collegeId: req.collegeId,
            userId: st._id,
            title: `New College Assessment: ${created.title}`,
            message: `${created.category.toUpperCase()} assessment (${created.durationMinutes} mins) is now open for your batch.`,
            type: 'assessment',
            link: '/assessments',
          }))
        );
      }

      await recordAudit({
        collegeId: req.collegeId,
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'COLLEGE_ASSESSMENT_CREATED',
        resourceType: 'CollegeAssessment',
        resourceId: created._id,
        req,
      });

      res.status(201).json({
        success: true,
        data: { ...created.toObject(), id: created._id.toString() },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/assessments/:id/analytics', async (req, res, next) => {
  try {
    const assessment = await CollegeAssessment.findOne({
      _id: req.params.id,
      ...req.collegeFilter,
    }).lean();
    if (!assessment) throw Errors.notFound('Assessment not found in your college.');

    const attempts = await CollegeAssessmentAttempt.find({ assessmentId: assessment._id })
      .populate('studentId', 'name email department graduationYear')
      .sort({ submittedAt: -1 })
      .lean();

    const avgPercentage = attempts.length
      ? Math.round(attempts.reduce((s, a) => s + a.percentage, 0) / attempts.length)
      : 0;

    res.json({
      success: true,
      data: {
        assessmentTitle: assessment.title,
        totalAttempts: attempts.length,
        avgPercentage,
        attempts: attempts.map((a) => ({
          id: a._id.toString(),
          student: a.studentId,
          score: a.score,
          maxScore: a.maxScore,
          percentage: a.percentage,
          submittedAt: a.submittedAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/assessments/:id', async (req, res, next) => {
  try {
    const deleted = await CollegeAssessment.findOneAndDelete({
      _id: req.params.id,
      ...req.collegeFilter,
    });
    if (!deleted) throw Errors.notFound('Assessment not found in your college.');
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Phase 4: College-Scoped Student Directory (no sensitive passwordHashes/tokens)
router.get('/students', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 60);
    const {
      search,
      department,
      degree,
      admissionYear,
      graduationYear,
      currentAcademicYear,
      status = 'all',
      sort = 'newest',
    } = req.query;

    const filter = { ...req.collegeFilter, role: 'student' };
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (department && department !== 'all') {
      filter.department = { $regex: escapeRegex(department), $options: 'i' };
    }
    if (degree && degree !== 'all') {
      filter.degree = { $regex: escapeRegex(degree), $options: 'i' };
    }
    if (admissionYear && admissionYear !== 'all') {
      filter.admissionYear = Number(admissionYear);
    }
    if (graduationYear && graduationYear !== 'all') {
      filter.graduationYear = Number(graduationYear);
    }
    if (currentAcademicYear && currentAcademicYear !== 'all') {
      filter.currentAcademicYear = { $regex: escapeRegex(currentAcademicYear), $options: 'i' };
    }
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: rx }, { email: rx }, { department: rx }];
    }

    const sortSpec =
      sort === 'name_asc'
        ? { name: 1 }
        : sort === 'readiness_desc'
          ? { readinessScore: -1, name: 1 }
          : sort === 'grad_year_asc'
            ? { graduationYear: 1, name: 1 }
            : { createdAt: -1 };

    const [items, total, facetUsers] = await Promise.all([
      User.find(filter)
        .select(
          'name email role userCategory collegeId degree department admissionYear graduationYear currentAcademicYear currentSemester readinessScore cgpa isActive isEmailVerified isSample createdAt'
        )
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
      User.find({ ...req.collegeFilter, role: 'student' })
        .select('department degree admissionYear graduationYear currentAcademicYear')
        .lean(),
    ]);

    const facets = {
      departments: Array.from(new Set(facetUsers.map((u) => u.department).filter(Boolean))).sort(),
      degrees: Array.from(new Set(facetUsers.map((u) => u.degree).filter(Boolean))).sort(),
      admissionYears: Array.from(new Set(facetUsers.map((u) => u.admissionYear).filter(Boolean))).sort((a, b) => b - a),
      graduationYears: Array.from(new Set(facetUsers.map((u) => u.graduationYear).filter(Boolean))).sort((a, b) => a - b),
      academicYears: Array.from(new Set(facetUsers.map((u) => u.currentAcademicYear).filter(Boolean))).sort(),
    };

    res.json({
      success: true,
      data: {
        items: items.map((u) => ({ ...u, id: u._id.toString() })),
        pagination: buildPaginationMeta({ page, limit, total }),
        facets,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Phase 4: College-Scoped Alumni Directory & Association Verification
router.get('/alumni', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 60);
    const { search, graduationYear, department, openToMentor = 'all', verifiedOnly = 'all' } = req.query;

    const filter = { ...req.collegeFilter, role: 'alumni' };
    if (graduationYear && graduationYear !== 'all') filter.graduationYear = Number(graduationYear);
    if (department && department !== 'all') {
      filter.department = { $regex: escapeRegex(department), $options: 'i' };
    }
    if (openToMentor === 'true') filter.isOpenToMentor = true;
    if (verifiedOnly === 'true') filter.alumniVerified = true;
    if (verifiedOnly === 'false') filter.alumniVerified = { $ne: true };
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: rx }, { email: rx }, { currentCompany: rx }, { currentJobRole: rx }];
    }

    const [alumni, total, facetAlumni] = await Promise.all([
      User.find(filter)
        .select(
          'name email role collegeId degree department graduationYear currentCompany currentJobRole isOpenToMentor mentorshipTopics alumniVerified alumniVerifiedAt links isActive createdAt'
        )
        .sort({ alumniVerified: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
      User.find({ ...req.collegeFilter, role: 'alumni' })
        .select('department graduationYear')
        .lean(),
    ]);

    const alumniIds = alumni.map((a) => a._id);
    const expAgg = alumniIds.length
      ? await InterviewExperience.aggregate([
          { $match: { authorId: { $in: alumniIds }, ...req.collegeFilter } },
          {
            $group: {
              _id: '$authorId',
              totalExperiences: { $sum: 1 },
              approvedExperiences: {
                $sum: { $cond: [{ $eq: ['$verificationStatus', 'approved'] }, 1, 0] },
              },
            },
          },
        ])
      : [];
    const expMap = new Map(expAgg.map((e) => [e._id.toString(), e]));

    res.json({
      success: true,
      data: {
        items: alumni.map((a) => {
          const id = a._id.toString();
          const exp = expMap.get(id) || { totalExperiences: 0, approvedExperiences: 0 };
          return {
            ...a,
            id,
            linkedin: a.links?.linkedin || '',
            totalExperiences: exp.totalExperiences,
            approvedExperiences: exp.approvedExperiences,
          };
        }),
        pagination: buildPaginationMeta({ page, limit, total }),
        facets: {
          departments: Array.from(new Set(facetAlumni.map((a) => a.department).filter(Boolean))).sort(),
          graduationYears: Array.from(
            new Set(facetAlumni.map((a) => a.graduationYear).filter(Boolean))
          ).sort((a, b) => b - a),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/alumni/:id/verify', async (req, res, next) => {
  try {
    const alumni = await User.findOne({ _id: req.params.id, ...req.collegeFilter, role: 'alumni' });
    if (!alumni) throw Errors.notFound('Alumnus not found in your college.');

    const verified = Boolean(req.body?.alumniVerified ?? true);
    alumni.alumniVerified = verified;
    alumni.alumniVerifiedBy = verified ? req.user._id : null;
    alumni.alumniVerifiedAt = verified ? new Date() : null;
    await alumni.save();

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: verified ? 'ALUMNI_ASSOCIATION_VERIFIED' : 'ALUMNI_ASSOCIATION_UNVERIFIED',
      resourceType: 'User',
      resourceId: alumni._id,
      metadata: { alumniName: alumni.name, graduationYear: alumni.graduationYear },
      req,
    });

    res.json({
      success: true,
      data: {
        id: alumni._id.toString(),
        alumniVerified: alumni.alumniVerified,
        alumniVerifiedAt: alumni.alumniVerifiedAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Phase 4: College-Scoped Interview Experience Queue (cleanly scoped alias)
router.get('/experiences', async (req, res, next) => {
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
        .populate('authorId', 'name role department graduationYear currentCompany currentJobRole isSample')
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
});

// Phase 4: College Admin Notifications
router.get('/notifications', async (req, res, next) => {
  try {
    const items = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    const unreadCount = items.filter((n) => !n.isRead).length;
    res.json({
      success: true,
      data: {
        items: items.map((n) => ({ ...n, id: n._id.toString() })),
        unreadCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Phase 4: College-Scoped Exports & Reports (CSV & XLSX, audited & tenant-isolated)
router.get('/reports/:reportType', async (req, res, next) => {
  try {
    const { reportType } = req.params;
    const format = String(req.query.format || 'csv').toLowerCase() === 'xlsx' ? 'xlsx' : 'csv';
    const cid = req.collegeId;
    const matchCollege = cid ? { collegeId: cid } : {};

    let columns = [];
    let rows = [];
    let sheetName = 'Report';

    if (reportType === 'student_registration') {
      sheetName = 'Student Registrations';
      columns = [
        { key: 'name', header: 'Name' },
        { key: 'email', header: 'Email' },
        { key: 'degree', header: 'Degree' },
        { key: 'department', header: 'Department' },
        { key: 'admissionYear', header: 'Admission Year' },
        { key: 'graduationYear', header: 'Graduation Year' },
        { key: 'currentAcademicYear', header: 'Academic Year' },
        { key: 'readinessScore', header: 'Readiness Score' },
        { key: 'status', header: 'Account Status' },
        { key: 'createdAt', header: 'Registered On' },
      ];
      const students = await User.find({ ...req.collegeFilter, role: 'student' })
        .select('name email degree department admissionYear graduationYear currentAcademicYear readinessScore isActive createdAt')
        .sort({ createdAt: -1 })
        .lean();
      rows = students.map((s) => ({
        name: s.name,
        email: s.email,
        degree: s.degree || 'Not Available',
        department: s.department || 'Not Available',
        admissionYear: s.admissionYear ?? 'Not Available',
        graduationYear: s.graduationYear ?? 'Not Available',
        currentAcademicYear: s.currentAcademicYear || 'Not Available',
        readinessScore: s.readinessScore ?? 0,
        status: s.isActive ? 'Active' : 'Suspended',
        createdAt: s.createdAt ? new Date(s.createdAt).toISOString().slice(0, 10) : '',
      }));
    } else if (reportType === 'department_students') {
      sheetName = 'Department Students';
      columns = [
        { key: 'department', header: 'Department' },
        { key: 'totalStudents', header: 'Total Students' },
        { key: 'activeStudents', header: 'Active Students' },
        { key: 'avgReadiness', header: 'Average Readiness Score' },
      ];
      const agg = await User.aggregate([
        { $match: { ...matchCollege, role: 'student' } },
        {
          $group: {
            _id: { $ifNull: ['$department', 'Unspecified'] },
            totalStudents: { $sum: 1 },
            activeStudents: { $sum: { $cond: ['$isActive', 1, 0] } },
            avgReadiness: { $avg: '$readinessScore' },
          },
        },
        { $sort: { totalStudents: -1 } },
      ]);
      rows = agg.map((d) => ({
        department: d._id || 'Unspecified',
        totalStudents: d.totalStudents,
        activeStudents: d.activeStudents,
        avgReadiness: d.avgReadiness != null ? Number(d.avgReadiness.toFixed(1)) : 0,
      }));
    } else if (reportType === 'alumni') {
      sheetName = 'College Alumni';
      columns = [
        { key: 'name', header: 'Name' },
        { key: 'email', header: 'Email' },
        { key: 'department', header: 'Department' },
        { key: 'graduationYear', header: 'Graduation Year' },
        { key: 'currentCompany', header: 'Current Company' },
        { key: 'currentJobRole', header: 'Current Role' },
        { key: 'mentor', header: 'Open to Mentor' },
        { key: 'verified', header: 'Association Verified' },
      ];
      const alumni = await User.find({ ...req.collegeFilter, role: 'alumni' })
        .select('name email department graduationYear currentCompany currentJobRole isOpenToMentor alumniVerified')
        .sort({ graduationYear: -1, name: 1 })
        .lean();
      rows = alumni.map((a) => ({
        name: a.name,
        email: a.email,
        department: a.department || 'Not Available',
        graduationYear: a.graduationYear ?? 'Not Available',
        currentCompany: a.currentCompany || 'Not Available',
        currentJobRole: a.currentJobRole || 'Not Available',
        mentor: a.isOpenToMentor ? 'Yes' : 'No',
        verified: a.alumniVerified ? 'Verified' : 'Unverified',
      }));
    } else if (reportType === 'annual_placement') {
      sheetName = 'Annual Placements';
      columns = [
        { key: 'academicYear', header: 'Academic Year' },
        { key: 'year', header: 'Year' },
        { key: 'studentsPlaced', header: 'Students Placed' },
        { key: 'totalOffers', header: 'Total Offers' },
        { key: 'participatingCompanies', header: 'Recruiting Companies' },
        { key: 'highestPackageLpa', header: 'Highest CTC (LPA)' },
        { key: 'averagePackageLpa', header: 'Average CTC (LPA)' },
        { key: 'medianPackageLpa', header: 'Median CTC (LPA)' },
      ];
      const college = cid ? await College.findById(cid).select('placementStatsByYear').lean() : null;
      rows = (college?.placementStatsByYear || []).map((s) => ({
        academicYear: s.academicYear,
        year: s.year,
        studentsPlaced: s.studentsPlaced,
        totalOffers: s.totalOffers,
        participatingCompanies: s.participatingCompanies,
        highestPackageLpa: s.highestPackageLpa,
        averagePackageLpa: s.averagePackageLpa,
        medianPackageLpa: s.medianPackageLpa,
      }));
    } else if (reportType === 'company_recruitment') {
      sheetName = 'Company Recruitment';
      columns = [
        { key: 'company', header: 'Company' },
        { key: 'academicYear', header: 'Academic Year' },
        { key: 'recruitmentType', header: 'Recruitment Type' },
        { key: 'roles', header: 'Roles' },
        { key: 'studentsSelected', header: 'Selected' },
        { key: 'studentsPlaced', header: 'Placed' },
        { key: 'offersIssued', header: 'Offers' },
        { key: 'verificationStatus', header: 'Verification Status' },
      ];
      const records = await PlacementRecord.find({ ...req.collegeFilter, isSample: { $ne: true } })
        .populate('companyId', 'name')
        .sort({ recruitmentYear: -1 })
        .lean();
      rows = records.map((r) => ({
        company: r.companyId?.name || 'Company',
        academicYear: r.academicYear,
        recruitmentType: r.recruitmentType || 'on_campus',
        roles: (r.roles || []).map((jr) => jr.title).join('; ') || 'Not Available',
        studentsSelected: r.studentsSelected,
        studentsPlaced: r.studentsPlaced,
        offersIssued: r.offersIssued,
        verificationStatus: r.verificationStatus,
      }));
    } else if (reportType === 'department_placement') {
      sheetName = 'Department Placements';
      columns = [
        { key: 'academicYear', header: 'Academic Year' },
        { key: 'department', header: 'Department' },
        { key: 'eligibleStudents', header: 'Eligible' },
        { key: 'studentsPlaced', header: 'Placed' },
        { key: 'placementPercentage', header: 'Placement %' },
        { key: 'highestPackageLpa', header: 'Highest LPA' },
        { key: 'averagePackageLpa', header: 'Average LPA' },
      ];
      const college = cid ? await College.findById(cid).select('placementStatsByYear').lean() : null;
      for (const yr of college?.placementStatsByYear || []) {
        for (const dep of yr.departmentStats || []) {
          rows.push({
            academicYear: yr.academicYear,
            department: dep.department,
            eligibleStudents: dep.eligibleStudents,
            studentsPlaced: dep.studentsPlaced,
            placementPercentage: dep.placementPercentage,
            highestPackageLpa: dep.highestPackageLpa,
            averagePackageLpa: dep.averagePackageLpa,
          });
        }
      }
    } else if (reportType === 'assessment_participation') {
      sheetName = 'Assessments';
      columns = [
        { key: 'title', header: 'Assessment Title' },
        { key: 'category', header: 'Category' },
        { key: 'durationMinutes', header: 'Duration (min)' },
        { key: 'questionCount', header: 'Questions' },
        { key: 'attemptsCount', header: 'Attempts' },
        { key: 'scheduledAt', header: 'Start Date' },
      ];
      const items = await CollegeAssessment.find({ ...req.collegeFilter, scope: 'college' })
        .sort({ createdAt: -1 })
        .lean();
      rows = items.map((a) => ({
        title: a.title,
        category: a.category,
        durationMinutes: a.durationMinutes,
        questionCount: a.questions?.length || 0,
        attemptsCount: a.attemptsCount || 0,
        scheduledAt: a.scheduledAt ? new Date(a.scheduledAt).toISOString().slice(0, 10) : 'Anytime',
      }));
    } else if (reportType === 'experience_contributions') {
      sheetName = 'Interview Experiences';
      columns = [
        { key: 'companyName', header: 'Company' },
        { key: 'role', header: 'Role' },
        { key: 'year', header: 'Year' },
        { key: 'authorName', header: 'Contributor' },
        { key: 'authorRole', header: 'Role Type' },
        { key: 'verificationStatus', header: 'Moderation Status' },
      ];
      const exps = await InterviewExperience.find({ ...req.collegeFilter })
        .populate('authorId', 'name role')
        .sort({ createdAt: -1 })
        .lean();
      rows = exps.map((e) => ({
        companyName: e.companyName,
        role: e.role,
        year: e.year,
        authorName: e.isAnonymous ? 'Anonymous' : e.authorId?.name || 'Member',
        authorRole: e.authorId?.role || 'student',
        verificationStatus: e.verificationStatus,
      }));
    } else {
      throw Errors.badRequest(`Unsupported college report type: ${reportType}`);
    }

    const exported = await buildTabularExport({ format, sheetName, columns, rows });

    await recordAudit({
      collegeId: req.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'ADMIN_REPORT_EXPORTED',
      resourceType: 'Report',
      resourceId: reportType,
      metadata: { reportType, format: exported.extension, rowCount: rows.length },
      req,
    });

    res.setHeader('Content-Type', exported.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ascendra-${reportType}.${exported.extension}"`
    );
    return res.send(exported.buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
