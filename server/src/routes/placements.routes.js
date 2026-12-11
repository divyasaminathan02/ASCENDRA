import fs from 'fs/promises';
import path from 'path';
import express from 'express';
import mongoose from 'mongoose';
import { optionalAuth } from '../middleware/auth.js';
import { College, SourceDocument } from '../models/index.js';
import {
  buildCollegePlacementIntelligence,
  getCollegeAvailableYears,
  queryCompanyCollegePlacements,
} from '../services/placementIntelligence.service.js';
import { Errors } from '../utils/AppError.js';

const router = express.Router();

// College placement intelligence overview + scoped year + companies + departments + trends
router.get('/college/:collegeId', optionalAuth, async (req, res, next) => {
  try {
    const { year, department, recruitmentType, search, page, limit } = req.query;
    const intel = await buildCollegePlacementIntelligence(req.params.collegeId, {
      year,
      department,
      recruitmentType,
      search,
      page,
      limit,
    });
    if (!intel) {
      throw Errors.notFound('College not found.');
    }
    res.json({ success: true, data: intel });
  } catch (err) {
    next(err);
  }
});

router.get('/college/:collegeId/years', optionalAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.collegeId)) {
      throw Errors.badRequest('Invalid college identifier.');
    }
    const college = await College.findOne({ _id: req.params.collegeId, isActive: true }).lean();
    if (!college) throw Errors.notFound('College not found.');

    const years = await getCollegeAvailableYears(college);
    res.json({ success: true, data: { collegeId: college._id.toString(), years } });
  } catch (err) {
    next(err);
  }
});

router.get('/college/:collegeId/statistics', optionalAuth, async (req, res, next) => {
  try {
    const intel = await buildCollegePlacementIntelligence(req.params.collegeId, {
      year: req.query.year,
    });
    if (!intel) throw Errors.notFound('College not found.');

    res.json({
      success: true,
      data: {
        college: intel.college,
        isDemoExcluded: intel.isDemoExcluded,
        availableYears: intel.availableYears,
        selectedYear: intel.selectedYear,
        overview: intel.overview,
        trends: intel.trends,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/college/:collegeId/companies', optionalAuth, async (req, res, next) => {
  try {
    const { year, department, recruitmentType, search, page = 1, limit = 25 } = req.query;
    const intel = await buildCollegePlacementIntelligence(req.params.collegeId, {
      year,
      department,
      recruitmentType,
      search,
      page,
      limit,
    });
    if (!intel) throw Errors.notFound('College not found.');

    res.json({
      success: true,
      data: {
        selectedYear: intel.selectedYear,
        items: intel.companyRecords,
        total: intel.companyRecordsTotal,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/college/:collegeId/departments', optionalAuth, async (req, res, next) => {
  try {
    const intel = await buildCollegePlacementIntelligence(req.params.collegeId, {
      year: req.query.year,
    });
    if (!intel) throw Errors.notFound('College not found.');

    let departments = intel.departmentStats || [];
    if (req.query.department && req.query.department !== 'all') {
      const target = String(req.query.department).toLowerCase();
      departments = departments.filter((d) => d.department.toLowerCase().includes(target));
    }

    res.json({
      success: true,
      data: {
        selectedYear: intel.selectedYear,
        academicYear: intel.overview?.academicYear || null,
        departments,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/company/:companyId', optionalAuth, async (req, res, next) => {
  try {
    const { state, collegeId, year, department, role, recruitmentType } = req.query;
    const result = await queryCompanyCollegePlacements(req.params.companyId, {
      state,
      collegeId,
      year,
      department,
      role,
      recruitmentType,
    });
    if (!result) {
      throw Errors.badRequest('Invalid company identifier.');
    }
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Controlled download of stored official supporting evidence files
router.get('/evidence/:docId', optionalAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.docId)) {
      throw Errors.badRequest('Invalid evidence document identifier.');
    }
    const doc = await SourceDocument.findById(req.params.docId).lean();
    if (!doc || !doc.fileStoragePath) {
      throw Errors.notFound('Uploaded evidence file not found.');
    }

    const isOwnerAdmin =
      req.user &&
      (req.user.role === 'superadmin' ||
        (req.user.role === 'admin' && req.user.collegeId?.toString() === doc.collegeId?.toString()));

    if (doc.verificationStatus !== 'VERIFIED' && !isOwnerAdmin) {
      throw Errors.forbidden('Unverified evidence documents are only accessible to authorized administrators.');
    }

    const resolvedPath = path.resolve(process.cwd(), doc.fileStoragePath);
    const uploadsRoot = path.resolve(process.cwd(), 'uploads', 'placement-evidence');
    if (!resolvedPath.startsWith(uploadsRoot)) {
      throw Errors.forbidden('Invalid file path.');
    }

    await fs.access(resolvedPath);
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${(doc.originalFileName || 'evidence').replace(/"/g, '')}"`
    );
    res.sendFile(resolvedPath);
  } catch (err) {
    next(err);
  }
});

export default router;
