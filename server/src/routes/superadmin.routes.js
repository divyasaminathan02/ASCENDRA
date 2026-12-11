import express from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  AuditLog,
  College,
  COLLEGE_DATA_ORIGINS,
  CollegeAssessment,
  Company,
  COMPANY_DATA_CLASSIFICATIONS,
  COMPANY_VERIFICATION_STATUSES,
  InterviewExperience,
  normalizeCompanyName,
  PlacementRecord,
  PLACEMENT_DATA_CLASSIFICATIONS,
  Post,
  RECRUITMENT_TYPES,
  User,
  VERIFICATION_STATUSES,
} from '../models/index.js';
import {
  buildRevisionSnapshot,
  serializePlacementRecord,
} from '../services/placementIntelligence.service.js';
import {
  findDuplicateCollegeGroups,
  mergeDuplicateCollege,
  normalizeCollegeName,
  syncRealIndianColleges,
} from '../services/collegeSync.service.js';
import {
  extractDomainFromUrl,
  findDuplicateCompanyGroups,
  findMatchingGlobalCompany,
  mergeDuplicateCompanies,
  syncCompaniesFromWikidata,
} from '../services/companySync.service.js';
import { Errors } from '../utils/AppError.js';
import { serializeUser } from '../utils/serializeUser.js';
import { recordAudit } from '../utils/audit.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/regex.js';

const router = express.Router();
router.use(requireAuth, requireRole('superadmin'));

const createCollegeSchema = z.object({
  name: z.string().trim().min(3).max(220),
  code: z.string().trim().min(2).max(32).toUpperCase(),
  collegeType: z
    .enum([
      'IIT',
      'NIT',
      'IIIT',
      'Institute of National Importance',
      'Public University',
      'Private University',
      'Autonomous College',
      'Engineering College',
      'University',
      'Research Institute',
      'Demo',
    ])
    .optional()
    .default('Engineering College'),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  country: z.string().trim().max(80).optional().default('India'),
  location: z.string().trim().max(160).optional().default(''),
  website: z.string().trim().max(250).optional().default(''),
  domain: z.string().trim().toLowerCase().optional().default(''),
  degreesOffered: z.array(z.string().trim()).optional().default([]),
  description: z.string().trim().max(1500).optional().default(''),
});

const toggleCollegeSchema = z.object({
  isActive: z.boolean().optional(),
  verificationStatus: z.enum(['VERIFIED', 'PENDING', 'UNVERIFIED']).optional(),
  dataOrigin: z.enum(COLLEGE_DATA_ORIGINS).optional(),
  name: z.string().trim().min(3).max(220).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).optional(),
  website: z.string().trim().max(250).optional(),
  degreesOffered: z.array(z.string().trim()).optional(),
  description: z.string().trim().max(1500).optional(),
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
    const { search, origin = 'all', verification = 'all' } = req.query;
    const filter = {};
    if (origin && origin !== 'all') filter.dataOrigin = origin;
    if (verification && verification !== 'all') filter.verificationStatus = verification;
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: rx }, { code: rx }, { city: rx }, { state: rx }, { aliases: rx }];
    }

    const [colleges, total, counts] = await Promise.all([
      College.find(filter).sort({ isSample: 1, verificationStatus: 1, name: 1 }).skip(skip).limit(limit).lean(),
      College.countDocuments(filter),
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

router.post('/colleges/sync', async (req, res, next) => {
  try {
    const maxPages = Math.min(6, Math.max(1, Number(req.body?.maxPages) || 4));
    const includeHipoLabs = req.body?.includeHipoLabs !== false;
    const summary = await syncRealIndianColleges({ maxPages, includeHipoLabs });

    await recordAudit({
      collegeId: req.user.collegeId || undefined,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COLLEGES_DIRECTORY_SYNCED',
      resourceType: 'College',
      resourceId: 'bulk-sync',
      metadata: summary,
      req,
    });

    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

router.get('/colleges/duplicates', async (_req, res, next) => {
  try {
    const duplicates = await findDuplicateCollegeGroups();
    res.json({ success: true, data: duplicates });
  } catch (err) {
    next(err);
  }
});

router.post('/colleges/merge', async (req, res, next) => {
  try {
    const { keepId, mergeId } = req.body || {};
    const result = await mergeDuplicateCollege({ keepId, mergeId });
    await recordAudit({
      collegeId: req.user.collegeId || undefined,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COLLEGE_DUPLICATE_MERGED',
      resourceType: 'College',
      resourceId: keepId,
      metadata: result,
      req,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/colleges', validate({ body: createCollegeSchema }), async (req, res, next) => {
  try {
    const norm = normalizeCollegeName(req.body.name);
    const existing = await College.findOne({
      $or: [{ code: req.body.code }, ...(norm ? [{ normalizedName: norm }] : [])],
    });
    if (existing) {
      throw Errors.conflict(`A matching college record (${existing.name} / ${existing.code}) already exists.`);
    }

    const college = await College.create({
      ...req.body,
      normalizedName: norm,
      sourceName: 'ASCENDRA Super Admin',
      dataOrigin: 'officially_verified',
      verificationStatus: 'VERIFIED',
      isSample: false,
    });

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
      { $set: req.body },
      { new: true }
    );
    if (!college) throw Errors.notFound('College not found.');
    res.json({ success: true, data: { ...college.toObject(), id: college._id.toString() } });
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

// Toggle/Approve College Admin Status
router.patch('/admins/:id', async (req, res, next) => {
  try {
    const updated = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'admin' },
      { $set: { isActive: Boolean(req.body.isActive) } },
      { new: true }
    ).populate('collegeId', 'name code city');
    if (!updated) throw Errors.notFound('College admin not found.');
    res.json({ success: true, data: serializeUser(updated) });
  } catch (err) {
    next(err);
  }
});

// Global Users Directory & Access Control
router.get('/users', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 50);
    const filter = {};
    if (req.query.role && req.query.role !== 'all') filter.role = req.query.role;
    if (req.query.search) {
      const rx = { $regex: escapeRegex(req.query.search), $options: 'i' };
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const [users, total] = await Promise.all([
      User.find(filter)
        .populate('collegeId', 'name code')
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

router.patch('/users/:id', async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
    if (req.body.role) updates.role = req.body.role;
    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    ).populate('collegeId', 'name code');
    if (!updated) throw Errors.notFound('User not found.');
    res.json({ success: true, data: serializeUser(updated) });
  } catch (err) {
    next(err);
  }
});

// Global Company Directory CRUD, Sync & Duplicate Resolution
const superadminCompanyCreateSchema = z.object({
  name: z.string().trim().min(2).max(140),
  industry: z.string().trim().max(100).optional().default('Technology'),
  primaryCategory: z.string().trim().max(100).optional().default(''),
  companyType: z.string().trim().max(80).optional().default(''),
  domain: z.string().trim().max(160).optional().default(''),
  website: z.string().trim().max(300).optional().default(''),
  careersUrl: z.string().trim().max(300).optional().default(''),
  linkedinUrl: z.string().trim().max(300).optional().default(''),
  logoUrl: z.string().trim().max(400).optional().default(''),
  headquarters: z.string().trim().max(160).optional().default(''),
  country: z.string().trim().max(100).optional().default(''),
  shortDescription: z.string().trim().max(400).optional().default(''),
  description: z.string().trim().max(1200).optional().default(''),
  detailedDescription: z.string().trim().max(4000).optional().default(''),
  rolesOffered: z.array(z.string().trim()).optional().default([]),
  dataClassification: z.enum(COMPANY_DATA_CLASSIFICATIONS).optional().default('admin_added'),
  verificationStatus: z.enum(COMPANY_VERIFICATION_STATUSES).optional().default('VERIFIED'),
  verificationNotes: z.string().trim().max(600).optional().default(''),
  sourceProvider: z.string().trim().max(120).optional().default('ASCENDRA Super Admin'),
  sourceUrl: z.string().trim().max(500).optional().default(''),
});

const superadminCompanyPatchSchema = superadminCompanyCreateSchema.partial();

router.get('/companies', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 20, 60);
    const filter = {};
    if (req.query.search) {
      const rx = { $regex: escapeRegex(req.query.search), $options: 'i' };
      filter.$or = [{ name: rx }, { industry: rx }, { primaryCategory: rx }, { domain: rx }];
    }
    if (req.query.classification && req.query.classification !== 'all') {
      filter.dataClassification = req.query.classification;
    }
    if (req.query.verificationStatus && req.query.verificationStatus !== 'all') {
      filter.verificationStatus = req.query.verificationStatus;
    }
    const [items, total] = await Promise.all([
      Company.find(filter).sort({ isGlobalCatalog: -1, name: 1 }).skip(skip).limit(limit).lean(),
      Company.countDocuments(filter),
    ]);
    res.json({
      success: true,
      data: {
        items: items.map((c) => ({ ...c, id: c._id.toString() })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/companies/duplicates', async (_req, res, next) => {
  try {
    const groups = await findDuplicateCompanyGroups();
    res.json({ success: true, data: groups });
  } catch (err) {
    next(err);
  }
});

router.post('/companies/sync', async (req, res, next) => {
  try {
    const { mode = 'enrich_and_discover', discoverLimit = 35, enrichLimit = 100 } = req.body || {};
    const stats = await syncCompaniesFromWikidata({
      actorId: req.user._id,
      mode,
      discoverLimit: Math.min(Number(discoverLimit) || 35, 60),
      enrichLimit: Math.min(Number(enrichLimit) || 100, 200),
    });
    await recordAudit({
      collegeId: req.user.collegeId || undefined,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COMPANY_WIKIDATA_SYNC',
      resourceType: 'Company',
      metadata: stats,
      req,
    });
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
});

router.post('/companies/merge', async (req, res, next) => {
  try {
    const { keepId, mergeId } = req.body || {};
    const merged = await mergeDuplicateCompanies({
      keepId,
      mergeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      req,
    });
    res.json({ success: true, data: { ...merged.toObject(), id: merged._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.post('/companies', validate({ body: superadminCompanyCreateSchema }), async (req, res, next) => {
  try {
    const cleanDomain = extractDomainFromUrl(req.body.domain || req.body.website);
    const existing = await findMatchingGlobalCompany({
      name: req.body.name,
      domain: cleanDomain,
    });
    if (existing) {
      throw Errors.conflict(
        `A matching company (${existing.name}${existing.domain ? ` / ${existing.domain}` : ''}) already exists in the catalog.`
      );
    }

    const slug = String(req.body.name)
      .trim()
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const category = req.body.primaryCategory || req.body.industry || 'Technology';
    const company = await Company.create({
      ...req.body,
      name: req.body.name.trim(),
      normalizedName: normalizeCompanyName(req.body.name),
      slug,
      industry: req.body.industry || category,
      primaryCategory: category,
      categories: [category],
      domain: cleanDomain,
      description: req.body.description || req.body.shortDescription || '',
      shortDescription: req.body.shortDescription || req.body.description || '',
      isGlobalCatalog: true,
      isSample: req.body.dataClassification === 'demo_data',
      source: req.body.sourceProvider || 'ASCENDRA Super Admin',
      verifiedAt: req.body.verificationStatus === 'VERIFIED' ? new Date() : null,
      createdBy: req.user._id,
      updatedBy: req.user._id,
      lastUpdated: new Date(),
    });

    await recordAudit({
      collegeId: req.user.collegeId || undefined,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COMPANY_CREATED',
      resourceType: 'Company',
      resourceId: company._id,
      req,
    });

    res.status(201).json({ success: true, data: { ...company.toObject(), id: company._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.patch('/companies/:id', validate({ body: superadminCompanyPatchSchema }), async (req, res, next) => {
  try {
    const existing = await Company.findById(req.params.id);
    if (!existing) throw Errors.notFound('Company not found.');

    const updates = { ...req.body, updatedBy: req.user._id, lastUpdated: new Date() };
    if (updates.name) {
      updates.normalizedName = normalizeCompanyName(updates.name);
    }
    if (updates.domain !== undefined || updates.website !== undefined) {
      updates.domain = extractDomainFromUrl(updates.domain || updates.website || existing.website);
    }
    if (updates.primaryCategory && (!existing.categories || !existing.categories.includes(updates.primaryCategory))) {
      updates.categories = Array.from(new Set([updates.primaryCategory, ...(existing.categories || [])]));
    }
    if (updates.verificationStatus === 'VERIFIED') {
      updates.verifiedAt = new Date();
      if (!updates.dataClassification && existing.dataClassification === 'source_imported') {
        updates.dataClassification = 'officially_verified';
      }
    }
    if (updates.description && !updates.shortDescription) {
      updates.shortDescription = updates.description.slice(0, 380);
    } else if (updates.shortDescription && !updates.description) {
      updates.description = updates.shortDescription;
    }

    const updated = await Company.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    ).lean();

    await recordAudit({
      collegeId: req.user.collegeId || undefined,
      actorId: req.user._id,
      actorRole: req.user.role,
      action:
        updates.verificationStatus === 'VERIFIED'
          ? 'COMPANY_VERIFIED'
          : updates.verificationStatus === 'REJECTED'
            ? 'COMPANY_REJECTED'
            : 'COMPANY_UPDATED',
      resourceType: 'Company',
      resourceId: existing._id,
      metadata: {
        name: updated.name,
        verificationStatus: updated.verificationStatus,
        dataClassification: updated.dataClassification,
      },
      req,
    });

    res.json({ success: true, data: { ...updated, id: updated._id.toString() } });
  } catch (err) {
    next(err);
  }
});

// Global Platform Assessments Management
router.get('/assessments', async (_req, res, next) => {
  try {
    const items = await CollegeAssessment.find({ scope: 'global' }).sort({ createdAt: -1 }).lean();
    res.json({
      success: true,
      data: items.map((a) => ({ ...a, id: a._id.toString(), questionCount: a.questions?.length || 0 })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/assessments', async (req, res, next) => {
  try {
    const created = await CollegeAssessment.create({
      collegeId: null,
      createdBy: req.user._id,
      scope: 'global',
      title: req.body.title,
      description: req.body.description || '',
      category: req.body.category || 'technical',
      durationMinutes: Number(req.body.durationMinutes || 30),
      questions: req.body.questions || [],
      isPublished: true,
    });
    res.status(201).json({ success: true, data: { ...created.toObject(), id: created._id.toString() } });
  } catch (err) {
    next(err);
  }
});

// Superadmin Platform Analytics & Content Moderation
router.get('/analytics', async (_req, res, next) => {
  try {
    const [collegesCount, companiesCount, recordsCount, experiencesCount, postsCount, usersByRole] =
      await Promise.all([
        College.countDocuments(),
        Company.countDocuments({ isGlobalCatalog: true }),
        PlacementRecord.countDocuments({ verificationStatus: 'VERIFIED' }),
        InterviewExperience.countDocuments(),
        Post.countDocuments(),
        User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      ]);

    const recentPosts = await Post.find()
      .populate('authorId', 'name role')
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();

    res.json({
      success: true,
      data: {
        totals: {
          collegesCount,
          companiesCount,
          recordsCount,
          experiencesCount,
          postsCount,
        },
        usersByRole: usersByRole.map((u) => ({ role: u._id, count: u.count })),
        recentPosts: recentPosts.map((p) => ({
          id: p._id.toString(),
          title: p.title || p.content.slice(0, 60),
          postType: p.postType,
          moderationStatus: p.moderationStatus,
          author: p.authorId,
          createdAt: p.createdAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/moderation/posts/:id', async (req, res, next) => {
  try {
    const updated = await Post.findByIdAndUpdate(
      req.params.id,
      { $set: { moderationStatus: req.body.moderationStatus || 'active' } },
      { new: true }
    );
    if (!updated) throw Errors.notFound('Post not found.');
    res.json({ success: true, data: { id: updated._id.toString(), moderationStatus: updated.moderationStatus } });
  } catch (err) {
    next(err);
  }
});

// Phase 3 Cross-College Placement Verification & Audit Oversight
const superadminVerifyPlacementSchema = z.object({
  verificationStatus: z.enum(VERIFICATION_STATUSES),
  dataClassification: z.enum(PLACEMENT_DATA_CLASSIFICATIONS).optional(),
  verificationNotes: z.string().trim().max(1000).optional().default(''),
  studentsSelected: z.coerce.number().int().min(0).nullable().optional(),
  offersIssued: z.coerce.number().int().min(0).nullable().optional(),
  studentsPlaced: z.coerce.number().int().min(0).nullable().optional(),
  recruitmentType: z.enum(RECRUITMENT_TYPES).optional(),
  sourceName: z.string().trim().max(240).optional(),
  sourceUrl: z.string().trim().max(600).optional(),
});

router.get('/placements', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 20, 60);
    const filter = {};
    if (req.query.collegeId && req.query.collegeId !== 'all') {
      filter.collegeId = req.query.collegeId;
    }
    if (req.query.companyId && req.query.companyId !== 'all') {
      filter.companyId = req.query.companyId;
    }
    if (req.query.year && req.query.year !== 'all') {
      filter.recruitmentYear = Number(req.query.year);
    }
    if (req.query.verificationStatus && req.query.verificationStatus !== 'all') {
      filter.verificationStatus = req.query.verificationStatus;
    }
    if (req.query.classification && req.query.classification !== 'all') {
      filter.dataClassification = req.query.classification;
    } else if (req.query.includeDemo !== 'true') {
      filter.isSample = { $ne: true };
    }

    const [items, total, pendingCount, verifiedCount, rejectedCount] = await Promise.all([
      PlacementRecord.find(filter)
        .populate('collegeId', 'name code city state universityAffiliation website placementPortalUrl')
        .populate('companyId', 'name slug domain website logoUrl industry primaryCategory')
        .populate('sourceDocumentId', 'title documentType sourceUrl academicYear originalFileName fileStoragePath verificationStatus')
        .populate('submittedBy', 'name role')
        .populate('verifiedBy', 'name role')
        .sort({ verificationStatus: 1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PlacementRecord.countDocuments(filter),
      PlacementRecord.countDocuments({ isSample: { $ne: true }, verificationStatus: 'PENDING' }),
      PlacementRecord.countDocuments({ isSample: { $ne: true }, verificationStatus: 'VERIFIED' }),
      PlacementRecord.countDocuments({ isSample: { $ne: true }, verificationStatus: 'REJECTED' }),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map(serializePlacementRecord),
        summary: { pendingCount, verifiedCount, rejectedCount },
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/placements/audit-logs', async (req, res, next) => {
  try {
    const logs = await AuditLog.find({
      resourceType: { $in: ['PlacementRecord', 'SourceDocument'] },
    })
      .populate('actorId', 'name email role')
      .populate('collegeId', 'name code')
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    res.json({
      success: true,
      data: logs.map((l) => ({
        id: l._id.toString(),
        action: l.action,
        resourceType: l.resourceType,
        resourceId: l.resourceId,
        actor: l.actorId ? { name: l.actorId.name, role: l.actorId.role } : null,
        college: l.collegeId ? { name: l.collegeId.name, code: l.collegeId.code } : null,
        metadata: l.metadata || {},
        createdAt: l.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/placements/:id/verify',
  validate({ body: superadminVerifyPlacementSchema }),
  async (req, res, next) => {
    try {
      const existing = await PlacementRecord.findById(req.params.id);
      if (!existing) throw Errors.notFound('Placement record not found.');

      const previousSnapshot = buildRevisionSnapshot(existing);
      existing.verificationStatus = req.body.verificationStatus;
      existing.verificationNotes = req.body.verificationNotes || '';

      if (req.body.studentsSelected !== undefined) existing.studentsSelected = req.body.studentsSelected;
      if (req.body.offersIssued !== undefined) existing.offersIssued = req.body.offersIssued;
      if (req.body.studentsPlaced !== undefined) existing.studentsPlaced = req.body.studentsPlaced;
      if (req.body.recruitmentType !== undefined) existing.recruitmentType = req.body.recruitmentType;
      if (req.body.sourceName !== undefined) existing.sourceName = req.body.sourceName;
      if (req.body.sourceUrl !== undefined) existing.sourceUrl = req.body.sourceUrl;

      if (req.body.verificationStatus === 'VERIFIED') {
        existing.lastVerifiedAt = new Date();
        existing.verifiedBy = req.user._id;
        existing.dataClassification = req.body.dataClassification || 'officially_verified';
      } else if (req.body.verificationStatus === 'REJECTED') {
        existing.dataClassification = 'rejected';
      } else if (req.body.dataClassification) {
        existing.dataClassification = req.body.dataClassification;
      }

      existing.revisionHistory.push({
        updatedAt: new Date(),
        updatedBy: req.user._id,
        actorRole: req.user.role,
        summary:
          req.body.verificationNotes || `Superadmin review: ${req.body.verificationStatus}`,
        previousSnapshot,
      });

      await existing.save();

      await recordAudit({
        collegeId: existing.collegeId,
        actorId: req.user._id,
        actorRole: req.user.role,
        action: `SUPERADMIN_PLACEMENT_${req.body.verificationStatus}`,
        resourceType: 'PlacementRecord',
        resourceId: existing._id,
        metadata: {
          verificationStatus: existing.verificationStatus,
          dataClassification: existing.dataClassification,
          notes: existing.verificationNotes,
        },
        req,
      });

      const populated = await PlacementRecord.findById(existing._id)
        .populate('collegeId', 'name code city state universityAffiliation website placementPortalUrl')
        .populate('companyId', 'name slug domain website logoUrl industry primaryCategory')
        .populate('sourceDocumentId', 'title documentType sourceUrl academicYear originalFileName fileStoragePath verificationStatus')
        .lean();

      res.json({ success: true, data: serializePlacementRecord(populated) });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
