import express from 'express';
import { requireAuth, scopeCollege } from '../middleware/auth.js';
import {
  Company,
  InterviewExperience,
  PlacementDrive,
  Question,
  Round,
} from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { serializeExperience } from '../services/experiences.service.js';

const router = express.Router();
router.use(requireAuth, scopeCollege);

router.get('/analytics/college', async (req, res, next) => {
  try {
    const companies = await Company.find({ ...req.collegeFilter }).lean();
    const drivesCount = await PlacementDrive.countDocuments({ ...req.collegeFilter });
    const experiencesCount = await InterviewExperience.countDocuments({
      ...req.collegeFilter,
      verificationStatus: 'approved',
    });

    const yearMap = new Map();
    const roleMap = new Map();
    const branchMap = new Map();

    for (const company of companies) {
      for (const stat of company.yearlyStats || []) {
        const prev = yearMap.get(stat.year) || {
          year: stat.year,
          offers: 0,
          companiesCount: 0,
          avgMaxPackage: 0,
        };
        prev.offers += stat.studentsHired || 0;
        prev.companiesCount += 1;
        prev.avgMaxPackage = Math.max(prev.avgMaxPackage, stat.maxPackageLpa || 0);
        yearMap.set(stat.year, prev);

        for (const br of stat.branchBreakdown || []) {
          branchMap.set(br.branch, (branchMap.get(br.branch) || 0) + (br.hires || 0));
        }
      }

      for (const mr of company.mostHiredRoles || []) {
        roleMap.set(mr.role, (roleMap.get(mr.role) || 0) + (mr.count || 0));
      }
    }

    const offersByYear = Array.from(yearMap.values()).sort((a, b) => a.year - b.year);
    const topRoles = Array.from(roleMap.entries())
      .map(([role, hires]) => ({ role, hires }))
      .sort((a, b) => b.hires - a.hires)
      .slice(0, 8);
    const branchTrends = Array.from(branchMap.entries())
      .map(([branch, hires]) => ({ branch, hires }))
      .sort((a, b) => b.hires - a.hires);

    const hasSampleData = companies.some((c) => c.isSample);

    res.json({
      success: true,
      data: {
        summary: {
          companiesVisited: companies.length,
          activeDrives: drivesCount,
          verifiedStories: experiencesCount,
          totalOffersRecorded: offersByYear.reduce((s, y) => s + y.offers, 0),
        },
        offersByYear,
        topRoles,
        branchTrends,
        source: hasSampleData ? 'SAMPLE Campus Placement Cell' : 'Campus Placement Cell',
        lastUpdated: new Date().toISOString(),
        hasSampleData,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 9, 50);
    const { search, role, minPackage, maxPackage, year, visitingStatus, tier, sort } = req.query;

    const filter = { ...req.collegeFilter };
    if (search) {
      const safeSearch = escapeRegex(search);
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { industry: { $regex: safeSearch, $options: 'i' } },
        { rolesOffered: { $regex: safeSearch, $options: 'i' } },
      ];
    }
    if (role && role !== 'all') {
      filter.rolesOffered = { $regex: escapeRegex(role), $options: 'i' };
    }
    if (visitingStatus && visitingStatus !== 'all') {
      filter.visitingStatus = visitingStatus;
    }
    if (tier && tier !== 'all') {
      filter.tier = tier;
    }
    if (year && year !== 'all') {
      filter.visitedYears = Number(year);
    }
    if (minPackage || maxPackage) {
      filter.averagePackageLpa = {};
      if (minPackage) filter.averagePackageLpa.$gte = Number(minPackage);
      if (maxPackage) filter.averagePackageLpa.$lte = Number(maxPackage);
    }

    const sortMap = {
      package_desc: { averagePackageLpa: -1, name: 1 },
      package_asc: { averagePackageLpa: 1, name: 1 },
      name_asc: { name: 1 },
      recent: { lastUpdated: -1, createdAt: -1 },
    };

    const [items, total, allCompaniesMeta] = await Promise.all([
      Company.find(filter)
        .sort(sortMap[sort] || sortMap.package_desc)
        .skip(skip)
        .limit(limit)
        .lean(),
      Company.countDocuments(filter),
      Company.find({ ...req.collegeFilter }).select('rolesOffered visitedYears').lean(),
    ]);

    const availableRoles = Array.from(
      new Set(allCompaniesMeta.flatMap((c) => c.rolesOffered || []))
    ).sort();
    const availableYears = Array.from(
      new Set(allCompaniesMeta.flatMap((c) => c.visitedYears || []))
    ).sort((a, b) => b - a);

    res.json({
      success: true,
      data: {
        items: items.map((c) => ({ ...c, id: c._id.toString() })),
        pagination: buildPaginationMeta({ page, limit, total }),
        facets: { roles: availableRoles, years: availableYears },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const company = await Company.findOne({ _id: req.params.id, ...req.collegeFilter }).lean();
    if (!company) {
      throw Errors.notFound('Company not found in your college.');
    }

    const [drives, questions, experiences] = await Promise.all([
      PlacementDrive.find({ ...req.collegeFilter, companyId: company._id })
        .sort({ deadline: 1 })
        .lean(),
      Question.find({ ...req.collegeFilter, companyId: company._id })
        .sort({ reportedCount: -1, difficulty: 1 })
        .lean(),
      InterviewExperience.find({
        ...req.collegeFilter,
        verificationStatus: 'approved',
        $or: [{ companyId: company._id }, { companyName: company.name }],
      })
        .populate('authorId', 'name role department graduationYear')
        .sort({ isVerifiedPost: -1, createdAt: -1 })
        .lean(),
    ]);

    const driveIds = drives.map((d) => d._id);
    const rounds = driveIds.length
      ? await Round.find({ ...req.collegeFilter, driveId: { $in: driveIds } })
          .sort({ order: 1 })
          .lean()
      : [];

    // Group questions by roundType -> topic
    const groupedMap = new Map();
    for (const q of questions) {
      const roundKey = q.roundType || 'coding';
      const topicKey = q.dsaTopic || q.category || 'general';
      if (!groupedMap.has(roundKey)) groupedMap.set(roundKey, new Map());
      const topicMap = groupedMap.get(roundKey);
      if (!topicMap.has(topicKey)) topicMap.set(topicKey, []);
      topicMap.get(topicKey).push({ ...q, id: q._id.toString() });
    }

    const groupedQuestions = Array.from(groupedMap.entries()).map(([roundType, topicMap]) => ({
      roundType,
      topics: Array.from(topicMap.entries()).map(([topic, items]) => ({
        topic,
        questions: items,
      })),
    }));

    res.json({
      success: true,
      data: {
        company: { ...company, id: company._id.toString() },
        drives: drives.map((d) => ({ ...d, id: d._id.toString() })),
        rounds,
        groupedQuestions,
        experiences: experiences.map((exp) => serializeExperience(exp, req.user)),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
