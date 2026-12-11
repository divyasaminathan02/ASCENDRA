import express from 'express';
import mongoose from 'mongoose';
import { requireAuth, requireEnrolledCollege, scopeCollege } from '../middleware/auth.js';
import {
  College,
  Company,
  InterviewExperience,
  PlacementDrive,
  PlacementRecord,
  Question,
  Round,
} from '../models/index.js';
import { COMPANY_CATEGORIES, REAL_WORLD_COMPANIES } from '../data/realCompaniesCatalog.js';
import { resolveCachedCompanyLogo, sanitizeDomain } from '../services/companyLogo.service.js';
import {
  buildIndustryFilterClause,
  DIRECTORY_INDUSTRY_FILTERS,
} from '../services/companySync.service.js';
import { Errors } from '../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/regex.js';
import { serializeExperience } from '../services/experiences.service.js';

const router = express.Router();

const catalogDomainBySlug = new Map(REAL_WORLD_COMPANIES.map((c) => [c.slug, c.domain]));

// Public cached logo resolver so <img src="/api/companies/logo/:identifier" /> works cleanly without exposing API keys
router.get('/logo/:identifier', async (req, res, next) => {
  try {
    const rawId = String(req.params.identifier || '').trim();
    const lowerId = rawId.toLowerCase();
    let domain = sanitizeDomain(req.query.domain || catalogDomainBySlug.get(lowerId) || '');

    let preferredLogoUrl = '';
    if (rawId && mongoose.connection.readyState === 1) {
      const orClauses = [{ slug: lowerId }];
      if (mongoose.Types.ObjectId.isValid(rawId)) {
        orClauses.push({ _id: rawId });
      }
      const company = await Company.findOne({ $or: orClauses }).select('domain website logoUrl').lean();
      if (!domain) {
        domain = sanitizeDomain(company?.domain || company?.website || '');
      }
      preferredLogoUrl = company?.logoUrl || '';
    }

    if (!domain) {
      domain = sanitizeDomain(rawId);
    }

    if (!domain && !preferredLogoUrl) {
      return res.status(404).end();
    }

    const resolved = await resolveCachedCompanyLogo(domain, preferredLogoUrl);
    if (!resolved) {
      return res.status(404).end();
    }

    res.setHeader('Content-Type', resolved.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    if (resolved.provider) {
      res.setHeader('X-Logo-Provider', resolved.provider);
    }
    return res.send(resolved.buffer);
  } catch (err) {
    return next(err);
  }
});

router.use(requireAuth, scopeCollege);

router.get('/analytics/college', requireEnrolledCollege, async (req, res, next) => {
  try {
    const [companies, drivesCount, experiencesCount, verifiedRecords] = await Promise.all([
      Company.find({ ...req.collegeFilter }).lean(),
      PlacementDrive.countDocuments({ ...req.collegeFilter }),
      InterviewExperience.countDocuments({
        ...req.collegeFilter,
        verificationStatus: 'approved',
      }),
      PlacementRecord.find({
        ...req.collegeFilter,
        verificationStatus: 'VERIFIED',
      })
        .populate('companyId', 'name slug primaryCategory')
        .lean(),
    ]);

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
          companiesVisited: Math.max(companies.length, verifiedRecords.length),
          activeDrives: drivesCount,
          verifiedStories: experiencesCount,
          totalOffersRecorded: offersByYear.reduce((s, y) => s + y.offers, 0),
          verifiedPlacementRecordsCount: verifiedRecords.length,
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
    const { page, limit, skip } = parsePagination(req.query, 12, 60);
    const {
      search,
      category,
      industry,
      classification,
      role,
      minPackage,
      maxPackage,
      year,
      visitingStatus,
      tier,
      hasVerifiedRecords,
      sort = 'colleges_desc',
    } = req.query;

    // Aggregate authentic VERIFIED placement records per companyId
    const verifiedStatsRaw = await PlacementRecord.aggregate([
      { $match: { verificationStatus: 'VERIFIED' } },
      {
        $group: {
          _id: '$companyId',
          colleges: { $addToSet: '$collegeId' },
          years: { $addToSet: '$recruitmentYear' },
          lastVerifiedAt: { $max: '$lastVerifiedAt' },
        },
      },
    ]);

    const verifiedStatsMap = new Map(
      verifiedStatsRaw.map((row) => [
        row._id.toString(),
        {
          verifiedCollegesCount: (row.colleges || []).length,
          availableYears: (row.years || []).sort((a, b) => b - a),
          lastVerifiedAt: row.lastVerifiedAt || null,
        },
      ])
    );

    const scopeClauses = req.collegeId
      ? [{ isGlobalCatalog: true }, { collegeId: req.collegeId }]
      : [{ isGlobalCatalog: true }];
    const andClauses = [
      { $or: scopeClauses },
      // Do not display demo_data or rejected entries as genuine companies in the public/student directory
      { isSample: { $ne: true } },
      { dataClassification: { $ne: 'demo_data' } },
      { verificationStatus: { $ne: 'REJECTED' } },
    ];

    if (search) {
      const safeSearch = escapeRegex(search);
      andClauses.push({
        $or: [
          { name: { $regex: safeSearch, $options: 'i' } },
          { normalizedName: { $regex: safeSearch, $options: 'i' } },
          { aliases: { $regex: safeSearch, $options: 'i' } },
          { industry: { $regex: safeSearch, $options: 'i' } },
          { primaryCategory: { $regex: safeSearch, $options: 'i' } },
          { categories: { $regex: safeSearch, $options: 'i' } },
          { headquarters: { $regex: safeSearch, $options: 'i' } },
          { rolesOffered: { $regex: safeSearch, $options: 'i' } },
          { domain: { $regex: safeSearch, $options: 'i' } },
        ],
      });
    }

    const activeIndustryFilter = industry && industry !== 'all' ? industry : category;
    const industryClause = buildIndustryFilterClause(activeIndustryFilter);
    if (industryClause) {
      andClauses.push(industryClause);
    }

    if (classification && classification !== 'all') {
      andClauses.push({ dataClassification: classification });
    }

    if (role && role !== 'all') {
      andClauses.push({ rolesOffered: { $regex: escapeRegex(role), $options: 'i' } });
    }

    if (visitingStatus && visitingStatus !== 'all') {
      andClauses.push({ visitingStatus });
    }

    if (tier && tier !== 'all') {
      andClauses.push({ tier });
    }

    if (minPackage || maxPackage) {
      const pkgFilter = {};
      if (minPackage) pkgFilter.$gte = Number(minPackage);
      if (maxPackage) pkgFilter.$lte = Number(maxPackage);
      andClauses.push({ averagePackageLpa: pkgFilter });
    }

    let yearMatchedCompanyIds = null;
    if (year && year !== 'all') {
      const numYear = Number(year);
      yearMatchedCompanyIds = await PlacementRecord.distinct('companyId', {
        verificationStatus: 'VERIFIED',
        recruitmentYear: numYear,
      });
      andClauses.push({
        $or: [{ visitedYears: numYear }, { _id: { $in: yearMatchedCompanyIds } }],
      });
    }

    if (hasVerifiedRecords === 'true') {
      const verifiedIds = Array.from(verifiedStatsMap.keys()).map(
        (id) => new mongoose.Types.ObjectId(id)
      );
      andClauses.push({ _id: { $in: verifiedIds } });
    }

    const filter = andClauses.length === 1 ? andClauses[0] : { $and: andClauses };

    let allFiltered = await Company.find(filter).lean();

    allFiltered = allFiltered.map((c) => {
      const vStats = verifiedStatsMap.get(c._id.toString()) || {
        verifiedCollegesCount: 0,
        availableYears: [],
        lastVerifiedAt: null,
      };
      const mergedYears = Array.from(
        new Set([...(vStats.availableYears || []), ...(c.visitedYears || [])])
      ).sort((a, b) => b - a);

      return {
        ...c,
        id: c._id.toString(),
        verifiedCollegesCount: vStats.verifiedCollegesCount,
        availableYears: vStats.availableYears.length > 0 ? vStats.availableYears : mergedYears,
        lastVerifiedAt: vStats.lastVerifiedAt,
      };
    });

    if (sort === 'name_asc') {
      allFiltered.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'name_desc') {
      allFiltered.sort((a, b) => b.name.localeCompare(a.name));
    } else if (sort === 'package_desc') {
      allFiltered.sort(
        (a, b) =>
          (b.averagePackageLpa || 0) - (a.averagePackageLpa || 0) ||
          b.verifiedCollegesCount - a.verifiedCollegesCount ||
          a.name.localeCompare(b.name)
      );
    } else if (sort === 'package_asc') {
      allFiltered.sort(
        (a, b) => (a.averagePackageLpa || 0) - (b.averagePackageLpa || 0) || a.name.localeCompare(b.name)
      );
    } else if (sort === 'recent') {
      allFiltered.sort(
        (a, b) =>
          new Date(b.lastVerifiedAt || b.lastUpdated || b.createdAt).getTime() -
          new Date(a.lastVerifiedAt || a.lastUpdated || a.createdAt).getTime()
      );
    } else {
      // colleges_desc (default): verified colleges first, then alphabetical
      allFiltered.sort(
        (a, b) => b.verifiedCollegesCount - a.verifiedCollegesCount || a.name.localeCompare(b.name)
      );
    }

    const total = allFiltered.length;
    const pagedItems = allFiltered.slice(skip, skip + limit);

    const [allCompaniesMeta, allVerifiedYears] = await Promise.all([
      Company.find({
        $or: scopeClauses,
        isSample: { $ne: true },
        dataClassification: { $ne: 'demo_data' },
        verificationStatus: { $ne: 'REJECTED' },
      })
        .select('rolesOffered visitedYears categories primaryCategory dataClassification')
        .lean(),
      PlacementRecord.distinct('recruitmentYear', { verificationStatus: 'VERIFIED' }),
    ]);

    const availableRoles = Array.from(
      new Set(allCompaniesMeta.flatMap((c) => c.rolesOffered || []))
    ).sort();
    const availableYears = Array.from(
      new Set([...allVerifiedYears, ...allCompaniesMeta.flatMap((c) => c.visitedYears || [])])
    ).sort((a, b) => b - a);

    const verifiedCollegesTotal = await College.countDocuments({
      _id: {
        $in: await PlacementRecord.distinct('collegeId', { verificationStatus: 'VERIFIED' }),
      },
    });

    res.json({
      success: true,
      data: {
        items: pagedItems,
        pagination: buildPaginationMeta({ page, limit, total }),
        summary: {
          totalCatalogCompanies: allCompaniesMeta.length,
          companiesWithVerifiedRecords: verifiedStatsMap.size,
          verifiedCollegesTotal,
        },
        facets: {
          industries: DIRECTORY_INDUSTRY_FILTERS,
          categories: COMPANY_CATEGORIES,
          roles: availableRoles,
          years: availableYears,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const scopeOr = req.collegeId
      ? [{ isGlobalCatalog: true }, { collegeId: req.collegeId }]
      : [{ isGlobalCatalog: true }];
    const matchClauses = [{ slug: idParam.toLowerCase() }];
    if (mongoose.Types.ObjectId.isValid(idParam)) {
      matchClauses.unshift({ _id: idParam });
    }

    const company = await Company.findOne({
      $and: [{ $or: scopeOr }, { $or: matchClauses }],
    }).lean();

    if (!company) {
      throw Errors.notFound('Company not found.');
    }

    const expScope = req.collegeId ? { collegeId: req.collegeId } : {};

    const [drives, questions, experiences, rawRecords] = await Promise.all([
      req.collegeId
        ? PlacementDrive.find({ collegeId: req.collegeId, companyId: company._id })
            .sort({ deadline: 1 })
            .lean()
        : Promise.resolve([]),
      req.collegeId
        ? Question.find({ collegeId: req.collegeId, companyId: company._id })
            .sort({ reportedCount: -1, difficulty: 1 })
            .lean()
        : Promise.resolve([]),
      InterviewExperience.find({
        ...expScope,
        verificationStatus: 'approved',
        $or: [{ companyId: company._id }, { companyName: company.name }],
      })
        .populate('authorId', 'name role department graduationYear')
        .sort({ isVerifiedPost: -1, createdAt: -1 })
        .lean(),
      PlacementRecord.find({
        companyId: company._id,
        $or: [{ verificationStatus: 'VERIFIED' }, { ...req.collegeFilter }],
      })
        .populate(
          'collegeId',
          'name code collegeType city state location website placementPortalUrl officialReportsUrl isSample'
        )
        .populate(
          'sourceDocumentId',
          'title documentType sourceUrl publicationDate academicYear publisher verificationStatus lastVerifiedAt'
        )
        .sort({ verificationStatus: -1, recruitmentYear: -1 })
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

    const collegeRecords = rawRecords
      .filter((r) => r.collegeId)
      .map((r) => ({
        ...r,
        id: r._id.toString(),
        college: {
          id: r.collegeId._id.toString(),
          name: r.collegeId.name,
          code: r.collegeId.code,
          collegeType: r.collegeId.collegeType || 'Engineering College',
          city: r.collegeId.city || '',
          state: r.collegeId.state || '',
          location:
            r.collegeId.location ||
            [r.collegeId.city, r.collegeId.state].filter(Boolean).join(', ') ||
            'India',
          website: r.collegeId.website || '',
          placementPortalUrl: r.collegeId.placementPortalUrl || '',
          officialReportsUrl: r.collegeId.officialReportsUrl || '',
          isSample: Boolean(r.collegeId.isSample),
        },
        sourceDocument: r.sourceDocumentId
          ? {
              id: r.sourceDocumentId._id.toString(),
              title: r.sourceDocumentId.title,
              documentType: r.sourceDocumentId.documentType,
              sourceUrl: r.sourceDocumentId.sourceUrl,
              publicationDate: r.sourceDocumentId.publicationDate,
              academicYear: r.sourceDocumentId.academicYear,
              publisher: r.sourceDocumentId.publisher,
              verificationStatus: r.sourceDocumentId.verificationStatus,
              lastVerifiedAt: r.sourceDocumentId.lastVerifiedAt,
            }
          : null,
      }));

    // Verified statistics strictly exclude PENDING/UNAVAILABLE/OUTDATED
    const verifiedOnly = collegeRecords.filter((r) => r.verificationStatus === 'VERIFIED');
    const verifiedCollegesCount = new Set(verifiedOnly.map((r) => r.college.id)).size;
    const availableYears = Array.from(new Set(verifiedOnly.map((r) => r.recruitmentYear))).sort(
      (a, b) => b - a
    );

    res.json({
      success: true,
      data: {
        company: {
          ...company,
          id: company._id.toString(),
          verifiedCollegesCount,
          availableYears,
        },
        collegeRecords,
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
