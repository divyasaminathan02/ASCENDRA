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
  getPlatformSettingsDoc,
  InterviewExperience,
  normalizeCompanyName,
  Notification,
  PlacementRecord,
  PLACEMENT_DATA_CLASSIFICATIONS,
  Post,
  RECRUITMENT_TYPES,
  User,
  USER_ROLES,
  VERIFICATION_STATUSES,
} from '../models/index.js';
import {
  buildRevisionSnapshot,
  serializePlacementRecord,
} from '../services/placementIntelligence.service.js';
import { applyModerationDecision, serializeExperience } from '../services/experiences.service.js';
import { buildTabularExport } from '../services/adminReports.service.js';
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
import { notifyCollegeAdmins } from '../utils/notifications.js';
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
    const { search, origin = 'all', verification = 'all', state = 'all', city = 'all' } = req.query;
    const filter = {};
    if (origin && origin !== 'all') filter.dataOrigin = origin;
    if (verification && verification !== 'all') filter.verificationStatus = verification;
    if (state && state !== 'all') filter.state = { $regex: escapeRegex(state), $options: 'i' };
    if (city && city !== 'all') filter.city = { $regex: escapeRegex(city), $options: 'i' };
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

// Toggle/Reassign/Revoke College Admin Access
const patchAdminSchema = z.object({
  isActive: z.boolean().optional(),
  collegeId: z.string().trim().optional(),
  revokeAccess: z.boolean().optional(),
});

router.patch('/admins/:id', validate({ body: patchAdminSchema }), async (req, res, next) => {
  try {
    const admin = await User.findOne({ _id: req.params.id, role: 'admin' });
    if (!admin) throw Errors.notFound('College admin not found.');

    const prevCollegeId = admin.collegeId?.toString() || null;
    const prevActive = admin.isActive;
    let action = 'COLLEGE_ADMIN_UPDATED';

    if (req.body.revokeAccess) {
      admin.role = 'student';
      admin.isActive = false;
      action = 'COLLEGE_ADMIN_REVOKED';
    } else {
      if (req.body.isActive !== undefined) {
        admin.isActive = Boolean(req.body.isActive);
        action = admin.isActive ? 'COLLEGE_ADMIN_ACTIVATED' : 'COLLEGE_ADMIN_DEACTIVATED';
      }
      if (req.body.collegeId) {
        const targetCollege = await College.findById(req.body.collegeId);
        if (!targetCollege) throw Errors.notFound('Target college not found.');
        admin.collegeId = targetCollege._id;
        action = 'COLLEGE_ADMIN_REASSIGNED';
      }
    }

    await admin.save();
    const populated = await User.findById(admin._id).populate('collegeId', 'name code city isSample');

    await recordAudit({
      collegeId: admin.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action,
      resourceType: 'User',
      resourceId: admin._id,
      metadata: {
        prevCollegeId,
        newCollegeId: admin.collegeId?.toString() || null,
        prevActive,
        newActive: admin.isActive,
        newRole: admin.role,
      },
      req,
    });

    res.json({ success: true, data: serializeUser(populated) });
  } catch (err) {
    next(err);
  }
});

router.get('/admins/:id/activity', async (req, res, next) => {
  try {
    const logs = await AuditLog.find({ actorId: req.params.id })
      .populate('collegeId', 'name code')
      .sort({ createdAt: -1 })
      .limit(25)
      .lean();
    res.json({
      success: true,
      data: logs.map((l) => ({
        id: l._id.toString(),
        action: l.action,
        resourceType: l.resourceType,
        resourceId: l.resourceId,
        outcome: l.outcome || 'success',
        college: l.collegeId,
        metadata: l.metadata || {},
        createdAt: l.createdAt,
      })),
    });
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
    if (req.query.userCategory && req.query.userCategory !== 'all') {
      filter.userCategory = req.query.userCategory;
    }
    if (req.query.collegeId && req.query.collegeId !== 'all') {
      filter.collegeId = req.query.collegeId;
    }
    if (req.query.status === 'active') filter.isActive = true;
    if (req.query.status === 'suspended') filter.isActive = false;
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

const patchGlobalUserSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(USER_ROLES).optional(),
  collegeId: z.string().trim().nullable().optional(),
  suspensionReason: z.string().trim().max(300).optional(),
});

router.patch('/users/:id', validate({ body: patchGlobalUserSchema }), async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) throw Errors.notFound('User not found.');
    if (target._id.toString() === req.user._id.toString()) {
      throw Errors.badRequest('You cannot suspend or downgrade your own superadmin account here.');
    }

    const prevRole = target.role;
    const prevActive = target.isActive;

    if (req.body.isActive !== undefined) target.isActive = Boolean(req.body.isActive);
    if (req.body.suspensionReason !== undefined) {
      target.suspensionReason = req.body.suspensionReason;
    }
    if (req.body.role) target.role = req.body.role;
    if (req.body.collegeId !== undefined) target.collegeId = req.body.collegeId || null;

    await target.save();
    const populated = await User.findById(target._id).populate('collegeId', 'name code');

    await recordAudit({
      collegeId: target.collegeId,
      actorId: req.user._id,
      actorRole: req.user.role,
      action:
        req.body.isActive === false
          ? 'USER_ACCOUNT_SUSPENDED'
          : req.body.isActive === true && prevActive === false
            ? 'USER_ACCOUNT_REACTIVATED'
            : 'SUPERADMIN_USER_UPDATED',
      resourceType: 'User',
      resourceId: target._id,
      metadata: {
        prevRole,
        newRole: target.role,
        prevActive,
        newActive: target.isActive,
        suspensionReason: target.suspensionReason || '',
      },
      req,
    });

    res.json({ success: true, data: serializeUser(populated) });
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
    const [
      usersCount,
      collegesCount,
      companiesCount,
      pendingCompaniesCount,
      totalPlacementRecords,
      recordsCount,
      pendingPlacementRecords,
      experiencesCount,
      pendingExperiencesCount,
      assessmentsCount,
      collegeAdminsCount,
      postsCount,
      usersByRole,
      userRegTrendRaw,
      placementGrowthRaw,
      verificationActivityRaw,
    ] = await Promise.all([
      User.countDocuments(),
      College.countDocuments({ isSample: { $ne: true } }),
      Company.countDocuments({ isGlobalCatalog: true, isSample: { $ne: true } }),
      Company.countDocuments({ isGlobalCatalog: true, isSample: { $ne: true }, verificationStatus: 'PENDING' }),
      PlacementRecord.countDocuments({ isSample: { $ne: true } }),
      PlacementRecord.countDocuments({ verificationStatus: 'VERIFIED', isSample: { $ne: true } }),
      PlacementRecord.countDocuments({ verificationStatus: 'PENDING', isSample: { $ne: true } }),
      InterviewExperience.countDocuments(),
      InterviewExperience.countDocuments({ verificationStatus: 'pending' }),
      CollegeAssessment.countDocuments(),
      User.countDocuments({ role: 'admin' }),
      Post.countDocuments(),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            users: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 12 },
      ]),
      PlacementRecord.aggregate([
        { $match: { isSample: { $ne: true } } },
        {
          $group: {
            _id: '$recruitmentYear',
            verified: { $sum: { $cond: [{ $eq: ['$verificationStatus', 'VERIFIED'] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $eq: ['$verificationStatus', 'PENDING'] }, 1, 0] } },
            total: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      AuditLog.aggregate([
        { $match: { createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            actions: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 14 },
      ]),
    ]);

    const roleCountMap = new Map(usersByRole.map((u) => [u._id, u.count]));
    const recentPosts = await Post.find()
      .populate('authorId', 'name role')
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();

    res.json({
      success: true,
      data: {
        totals: {
          usersCount,
          incomingStudentsCount: roleCountMap.get('incoming_student') || 0,
          currentStudentsCount: roleCountMap.get('student') || 0,
          alumniCount: roleCountMap.get('alumni') || 0,
          collegesCount,
          companiesCount,
          pendingCompaniesCount,
          totalPlacementRecords,
          recordsCount,
          verifiedPlacementRecords: recordsCount,
          pendingPlacementRecords,
          experiencesCount,
          pendingExperiencesCount,
          assessmentsCount,
          collegeAdminsCount,
          postsCount,
        },
        usersByRole: usersByRole.map((u) => ({ role: u._id, count: u.count })),
        userRegistrationTrends: userRegTrendRaw.map((r) => ({ month: r._id, users: r.users })),
        placementGrowthTrends: placementGrowthRaw.map((p) => ({
          year: String(p._id),
          verified: p.verified,
          pending: p.pending,
          total: p.total,
        })),
        verificationActivity: verificationActivityRaw.map((v) => ({
          date: v._id,
          actions: v.actions,
        })),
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

      if (req.body.verificationStatus === 'REJECTED' || req.body.verificationStatus === 'VERIFIED') {
        await notifyCollegeAdmins(existing.collegeId, {
          title: `Placement Record ${req.body.verificationStatus}`,
          message: `Super Admin marked a ${existing.academicYear} placement record as ${req.body.verificationStatus}.${req.body.verificationNotes ? ` Note: ${req.body.verificationNotes}` : ''}`,
          type: req.body.verificationStatus === 'REJECTED' ? 'warning' : 'success',
          link: '/admin/college?tab=placement-records',
        });
      }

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

// Phase 4: Global Interview Experiences Moderation Queue
router.get('/experiences', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 50);
    const { status = 'all', collegeId, search } = req.query;
    const filter = {};
    if (collegeId && collegeId !== 'all') filter.collegeId = collegeId;
    if (status === 'reported') {
      filter['reports.0'] = { $exists: true };
    } else if (status !== 'all') {
      filter.verificationStatus = status;
    }
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ companyName: rx }, { role: rx }, { tips: rx }];
    }

    const [items, total] = await Promise.all([
      InterviewExperience.find(filter)
        .populate('authorId', 'name role department graduationYear isSample')
        .populate('collegeId', 'name code city')
        .sort({ verificationStatus: 1, createdAt: -1 })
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

const superadminModerateExpSchema = z.object({
  action: z.enum(['approve', 'reject', 'request_correction', 'edit']),
  reason: z.string().trim().max(500).optional().default(''),
});

router.patch(
  '/experiences/:id/moderate',
  validate({ body: superadminModerateExpSchema }),
  async (req, res, next) => {
    try {
      const exp = await InterviewExperience.findById(req.params.id).populate(
        'authorId',
        'name role department graduationYear'
      );
      if (!exp) throw Errors.notFound('Interview experience not found.');

      applyModerationDecision({
        experience: exp,
        action: req.body.action,
        moderatorId: req.user._id,
        moderatorRole: req.user.role,
        reason: req.body.reason,
      });
      await exp.save();

      await recordAudit({
        collegeId: exp.collegeId,
        actorId: req.user._id,
        actorRole: req.user.role,
        action: `SUPERADMIN_EXPERIENCE_${req.body.action.toUpperCase()}`,
        resourceType: 'InterviewExperience',
        resourceId: exp._id,
        metadata: { reason: req.body.reason, companyName: exp.companyName },
        req,
      });

      if (exp.authorId?._id) {
        await Notification.create({
          collegeId: exp.collegeId,
          userId: exp.authorId._id,
          title: `Experience Review: ${exp.companyName}`,
          message: `Platform moderator updated status to ${exp.verificationStatus}.${req.body.reason ? ` Note: ${req.body.reason}` : ''}`,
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

// Phase 4: Global Administrative Audit Logs (never exposes tokens/secrets)
router.get('/audit-logs', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 20, 60);
    const filter = {};
    if (req.query.action) {
      filter.action = { $regex: escapeRegex(req.query.action), $options: 'i' };
    }
    if (req.query.resourceType && req.query.resourceType !== 'all') {
      filter.resourceType = req.query.resourceType;
    }
    if (req.query.actorRole && req.query.actorRole !== 'all') {
      filter.actorRole = req.query.actorRole;
    }
    if (req.query.collegeId && req.query.collegeId !== 'all') {
      filter.collegeId = req.query.collegeId;
    }

    const [items, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actorId', 'name email role')
        .populate('collegeId', 'name code')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map((l) => ({
          id: l._id.toString(),
          action: l.action,
          resourceType: l.resourceType,
          resourceId: l.resourceId,
          outcome: l.outcome || 'success',
          actor: l.actorId ? { name: l.actorId.name, role: l.actorId.role } : null,
          actorRole: l.actorRole,
          college: l.collegeId ? { name: l.collegeId.name, code: l.collegeId.code } : null,
          metadata: l.metadata || {},
          createdAt: l.createdAt,
        })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Phase 4: Super Admin Notifications & Pending Attention Queue Summary
router.get('/notifications', async (req, res, next) => {
  try {
    const [items, pendingColleges, pendingCompanies, pendingPlacements, reportedExperiences] =
      await Promise.all([
        Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(30).lean(),
        College.countDocuments({ verificationStatus: 'PENDING', isSample: { $ne: true } }),
        Company.countDocuments({ verificationStatus: 'PENDING', isSample: { $ne: true } }),
        PlacementRecord.countDocuments({ verificationStatus: 'PENDING', isSample: { $ne: true } }),
        InterviewExperience.countDocuments({ 'reports.0': { $exists: true } }),
      ]);

    res.json({
      success: true,
      data: {
        items: items.map((n) => ({ ...n, id: n._id.toString() })),
        unreadCount: items.filter((n) => !n.isRead).length,
        pendingAttention: {
          pendingColleges,
          pendingCompanies,
          pendingPlacements,
          reportedExperiences,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// Phase 4: Controlled Platform Configuration (Zero Server Secrets Exposed)
router.get('/settings', async (_req, res, next) => {
  try {
    const settings = await getPlatformSettingsDoc();
    res.json({ success: true, data: settings.toObject() });
  } catch (err) {
    next(err);
  }
});

const settingsPatchSchema = z.object({
  supportedAcademicYears: z.array(z.string().trim().min(4).max(24)).optional(),
  supportedDegrees: z.array(z.string().trim().min(1).max(60)).optional(),
  departmentCategories: z.array(z.string().trim().min(2).max(120)).optional(),
  industryCategories: z.array(z.string().trim().min(2).max(120)).optional(),
  announcements: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(160),
        message: z.string().trim().min(2).max(800),
        audience: z.enum(['all', 'students', 'alumni', 'admins']).default('all'),
        active: z.boolean().default(true),
      })
    )
    .optional(),
  registrationOpen: z.boolean().optional(),
  allowIncomingStudentRegistration: z.boolean().optional(),
  allowAlumniRegistration: z.boolean().optional(),
  requireEmailVerification: z.boolean().optional(),
  requirePlacementEvidence: z.boolean().optional(),
  allowAdminDirectPublish: z.boolean().optional(),
  suspensionPolicyNotes: z.string().trim().max(800).optional(),
});

router.patch('/settings', validate({ body: settingsPatchSchema }), async (req, res, next) => {
  try {
    const settings = await getPlatformSettingsDoc();
    for (const [key, val] of Object.entries(req.body)) {
      if (val !== undefined) settings[key] = val;
    }
    settings.updatedBy = req.user._id;
    await settings.save();

    await recordAudit({
      collegeId: null,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PLATFORM_SETTINGS_UPDATED',
      resourceType: 'PlatformSettings',
      resourceId: settings._id,
      metadata: { updatedKeys: Object.keys(req.body) },
      req,
    });

    res.json({ success: true, data: settings.toObject() });
  } catch (err) {
    next(err);
  }
});

// Phase 4: Super Admin Global Reports & CSV/XLSX Exports
router.get('/reports/:reportType', async (req, res, next) => {
  try {
    const { reportType } = req.params;
    const format = String(req.query.format || 'csv').toLowerCase() === 'xlsx' ? 'xlsx' : 'csv';
    let columns = [];
    let rows = [];
    let sheetName = 'Platform Report';

    if (reportType === 'platform_users') {
      sheetName = 'Platform Users';
      columns = [
        { key: 'name', header: 'Name' },
        { key: 'email', header: 'Email' },
        { key: 'role', header: 'Role' },
        { key: 'userCategory', header: 'User Category' },
        { key: 'college', header: 'College' },
        { key: 'department', header: 'Department' },
        { key: 'isActive', header: 'Active' },
        { key: 'createdAt', header: 'Registered Date' },
      ];
      const users = await User.find()
        .select('name email role userCategory collegeId department isActive createdAt')
        .populate('collegeId', 'name')
        .sort({ createdAt: -1 })
        .limit(5000)
        .lean();
      rows = users.map((u) => ({
        name: u.name,
        email: u.email,
        role: u.role,
        userCategory: u.userCategory,
        college: u.collegeId?.name || 'None',
        department: u.department || 'Not Available',
        isActive: u.isActive ? 'Yes' : 'Suspended',
        createdAt: u.createdAt ? new Date(u.createdAt).toISOString().slice(0, 10) : '',
      }));
    } else if (reportType === 'college_activity') {
      sheetName = 'College Activity';
      columns = [
        { key: 'name', header: 'College' },
        { key: 'code', header: 'Code' },
        { key: 'state', header: 'State' },
        { key: 'city', header: 'City' },
        { key: 'verificationStatus', header: 'Status' },
        { key: 'dataOrigin', header: 'Origin' },
        { key: 'isActive', header: 'Active' },
      ];
      const cols = await College.find({ isSample: { $ne: true } }).sort({ name: 1 }).lean();
      rows = cols.map((c) => ({
        name: c.name,
        code: c.code,
        state: c.state || 'Not Available',
        city: c.city || 'Not Available',
        verificationStatus: c.verificationStatus,
        dataOrigin: c.dataOrigin,
        isActive: c.isActive ? 'Active' : 'Inactive',
      }));
    } else if (reportType === 'company_directory') {
      sheetName = 'Company Directory';
      columns = [
        { key: 'name', header: 'Company' },
        { key: 'primaryCategory', header: 'Industry' },
        { key: 'domain', header: 'Domain' },
        { key: 'headquarters', header: 'Headquarters' },
        { key: 'dataClassification', header: 'Classification' },
        { key: 'verificationStatus', header: 'Status' },
      ];
      const comps = await Company.find({ isGlobalCatalog: true, isSample: { $ne: true } })
        .sort({ name: 1 })
        .lean();
      rows = comps.map((c) => ({
        name: c.name,
        primaryCategory: c.primaryCategory || c.industry,
        domain: c.domain || 'Not Available',
        headquarters: c.headquarters || 'Not Available',
        dataClassification: c.dataClassification || 'source_imported',
        verificationStatus: c.verificationStatus || 'PENDING',
      }));
    } else if (reportType === 'global_placements') {
      sheetName = 'Global Placements';
      columns = [
        { key: 'college', header: 'College' },
        { key: 'company', header: 'Company' },
        { key: 'academicYear', header: 'Academic Year' },
        { key: 'recruitmentType', header: 'Type' },
        { key: 'studentsSelected', header: 'Selected' },
        { key: 'studentsPlaced', header: 'Placed' },
        { key: 'offersIssued', header: 'Offers' },
        { key: 'verificationStatus', header: 'Verification' },
        { key: 'dataClassification', header: 'Classification' },
      ];
      const recs = await PlacementRecord.find({ isSample: { $ne: true } })
        .populate('collegeId', 'name')
        .populate('companyId', 'name')
        .sort({ recruitmentYear: -1 })
        .lean();
      rows = recs.map((r) => ({
        college: r.collegeId?.name || 'College',
        company: r.companyId?.name || 'Company',
        academicYear: r.academicYear,
        recruitmentType: r.recruitmentType || 'on_campus',
        studentsSelected: r.studentsSelected,
        studentsPlaced: r.studentsPlaced,
        offersIssued: r.offersIssued,
        verificationStatus: r.verificationStatus,
        dataClassification: r.dataClassification || 'officially_verified',
      }));
    } else if (reportType === 'verification_activity' || reportType === 'admin_activity') {
      sheetName = reportType === 'verification_activity' ? 'Verification Activity' : 'Admin Activity';
      columns = [
        { key: 'action', header: 'Action' },
        { key: 'actor', header: 'Actor' },
        { key: 'actorRole', header: 'Role' },
        { key: 'college', header: 'College' },
        { key: 'resourceType', header: 'Resource' },
        { key: 'outcome', header: 'Outcome' },
        { key: 'createdAt', header: 'Timestamp' },
      ];
      const logs = await AuditLog.find()
        .populate('actorId', 'name')
        .populate('collegeId', 'name')
        .sort({ createdAt: -1 })
        .limit(1000)
        .lean();
      rows = logs.map((l) => ({
        action: l.action,
        actor: l.actorId?.name || l.actorRole || 'System',
        actorRole: l.actorRole,
        college: l.collegeId?.name || 'Platform',
        resourceType: l.resourceType,
        outcome: l.outcome || 'success',
        createdAt: l.createdAt ? new Date(l.createdAt).toISOString() : '',
      }));
    } else {
      throw Errors.badRequest(`Unsupported superadmin report type: ${reportType}`);
    }

    const exported = await buildTabularExport({ format, sheetName, columns, rows });

    await recordAudit({
      collegeId: null,
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'SUPERADMIN_REPORT_EXPORTED',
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
