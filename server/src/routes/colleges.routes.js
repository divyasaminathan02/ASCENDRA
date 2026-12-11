import express from 'express';
import mongoose from 'mongoose';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import {
  College,
  Company,
  Department,
  InterviewExperience,
  PlacementRecord,
  User,
} from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/regex.js';

const router = express.Router();

// Landing page genuine public overview using real MongoDB records (zero fabricated figures)
router.get('/landing/summary', optionalAuth, async (_req, res, next) => {
  try {
    const [
      collegesCount,
      companiesCount,
      verifiedRecordsCount,
      approvedExperiencesCount,
      membersCount,
      featuredColleges,
      featuredCompanies,
      featuredExperiences,
    ] = await Promise.all([
      College.countDocuments({ isActive: true }),
      Company.countDocuments({ $or: [{ isGlobalCatalog: true }, { verificationStatus: 'VERIFIED' }] }),
      PlacementRecord.countDocuments({ verificationStatus: 'VERIFIED' }),
      InterviewExperience.countDocuments({ verificationStatus: 'approved' }),
      User.countDocuments({ isActive: true, role: { $in: ['incoming_student', 'student', 'alumni'] } }),
      College.find({ isActive: true })
        .select('name code city state location collegeType degreesOffered departments placementStatsByYear logoUrl coverImageUrl isSample')
        .sort({ isSample: 1, verificationStatus: 1, name: 1 })
        .limit(6)
        .lean(),
      Company.find({ isGlobalCatalog: true })
        .select('name slug primaryCategory industry domain website rolesOffered')
        .sort({ name: 1 })
        .limit(18)
        .lean(),
      InterviewExperience.find({ verificationStatus: 'approved' })
        .populate('authorId', 'name role currentCompany currentJobRole graduationYear avatarUrl')
        .populate('collegeId', 'name code city')
        .sort({ isVerifiedPost: -1, createdAt: -1 })
        .limit(4)
        .lean(),
    ]);

    const collegeIds = featuredColleges.map((c) => c._id);
    const [recordAgg, expAgg] = await Promise.all([
      PlacementRecord.aggregate([
        { $match: { collegeId: { $in: collegeIds }, verificationStatus: 'VERIFIED' } },
        {
          $group: {
            _id: '$collegeId',
            companiesSet: { $addToSet: '$companyId' },
            recordsCount: { $sum: 1 },
          },
        },
      ]),
      InterviewExperience.aggregate([
        { $match: { collegeId: { $in: collegeIds }, verificationStatus: 'approved' } },
        { $group: { _id: '$collegeId', count: { $sum: 1 } } },
      ]),
    ]);

    const recordMap = new Map(
      recordAgg.map((r) => [
        r._id.toString(),
        { companiesCount: r.companiesSet?.length || 0, recordsCount: r.recordsCount || 0 },
      ])
    );
    const expMap = new Map(expAgg.map((e) => [e._id.toString(), e.count]));

    res.json({
      success: true,
      data: {
        stats: {
          collegesCount,
          companiesCount,
          verifiedRecordsCount,
          approvedExperiencesCount,
          membersCount,
        },
        featuredColleges: featuredColleges.map((c) => {
          const cid = c._id.toString();
          const stats = recordMap.get(cid) || { companiesCount: 0, recordsCount: 0 };
          const latestStat =
            Array.isArray(c.placementStatsByYear) && c.placementStatsByYear.length
              ? [...c.placementStatsByYear].sort((a, b) => b.year - a.year)[0]
              : null;
          return {
            id: cid,
            name: c.name,
            code: c.code,
            city: c.city || '',
            state: c.state || '',
            location: c.location || [c.city, c.state].filter(Boolean).join(', '),
            collegeType: c.collegeType,
            degreesOffered: c.degreesOffered || [],
            departmentsCount: c.departments?.length || 0,
            logoUrl: c.logoUrl || '',
            coverImageUrl: c.coverImageUrl || '',
            recruitingCompaniesCount: stats.companiesCount,
            verifiedRecordsCount: stats.recordsCount,
            alumniExperiencesCount: expMap.get(cid) || 0,
            latestPlacementStat: latestStat,
            isSample: Boolean(c.isSample),
          };
        }),
        featuredCompanies: featuredCompanies.map((comp) => ({
          id: comp._id.toString(),
          name: comp.name,
          slug: comp.slug,
          category: comp.primaryCategory || comp.industry,
          domain: comp.domain,
          website: comp.website,
          rolesOffered: comp.rolesOffered || [],
        })),
        featuredExperiences: featuredExperiences.map((exp) => ({
          id: exp._id.toString(),
          companyName: exp.companyName,
          role: exp.role,
          year: exp.year,
          difficulty: exp.difficulty,
          outcome: exp.outcome,
          roundsCount: exp.roundsSummary?.length || 0,
          questionsCount:
            (exp.questionsAsked?.length || 0) +
            (exp.technicalQuestions?.length || 0) +
            (exp.codingProblems?.length || 0),
          tips: exp.tips || '',
          isVerifiedAlumni: Boolean(exp.isVerifiedPost && exp.authorId?.role === 'alumni'),
          authorName: exp.isAnonymous ? 'Anonymous Alumni' : exp.authorId?.name || 'Campus Member',
          authorRole: exp.authorId?.currentJobRole || exp.authorId?.role || 'alumni',
          authorCompany: exp.authorId?.currentCompany || '',
          authorAvatar: exp.isAnonymous ? '' : exp.authorId?.avatarUrl || '',
          collegeName: exp.collegeId?.name || exp.authorCollegeName || '',
          collegeCode: exp.collegeId?.code || '',
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Searchable College Directory
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12, 50);
    const { search, degree, department, location, collegeType, sort = 'name_asc' } = req.query;

    const filter = { isActive: true };
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: rx }, { code: rx }, { city: rx }, { state: rx }, { location: rx }];
    }
    if (location && location !== 'all') {
      const locRx = { $regex: escapeRegex(location), $options: 'i' };
      filter.$and = [...(filter.$and || []), { $or: [{ city: locRx }, { state: locRx }, { location: locRx }] }];
    }
    if (degree && degree !== 'all') {
      filter.degreesOffered = { $regex: escapeRegex(degree), $options: 'i' };
    }
    if (department && department !== 'all') {
      filter['departments.name'] = { $regex: escapeRegex(department), $options: 'i' };
    }
    if (collegeType && collegeType !== 'all') {
      filter.collegeType = collegeType;
    }

    const sortSpec =
      sort === 'name_desc'
        ? { name: -1 }
        : sort === 'established_asc'
          ? { establishedYear: 1, name: 1 }
          : { isSample: 1, name: 1 };

    const [colleges, total, allColleges] = await Promise.all([
      College.find(filter).sort(sortSpec).skip(skip).limit(limit).lean(),
      College.countDocuments(filter),
      College.find({ isActive: true }).select('degreesOffered departments city state collegeType').lean(),
    ]);

    const ids = colleges.map((c) => c._id);
    const [recAgg, expAgg] = await Promise.all([
      PlacementRecord.aggregate([
        { $match: { collegeId: { $in: ids }, verificationStatus: 'VERIFIED' } },
        {
          $group: {
            _id: '$collegeId',
            companies: { $addToSet: '$companyId' },
            recordsCount: { $sum: 1 },
            latestYear: { $max: '$recruitmentYear' },
          },
        },
      ]),
      InterviewExperience.aggregate([
        { $match: { collegeId: { $in: ids }, verificationStatus: 'approved' } },
        { $group: { _id: '$collegeId', count: { $sum: 1 } } },
      ]),
    ]);

    const recMap = new Map(recAgg.map((r) => [r._id.toString(), r]));
    const expMap = new Map(expAgg.map((e) => [e._id.toString(), e.count]));
    const shortlistedSet = new Set(
      (req.user?.interestedCollegeIds || []).map((c) => (c._id || c).toString())
    );

    const degreeFacets = new Set();
    const deptFacets = new Set();
    const cityFacets = new Set();
    for (const c of allColleges) {
      for (const d of c.degreesOffered || []) degreeFacets.add(d);
      for (const dep of c.departments || []) if (dep.name) deptFacets.add(dep.name);
      if (c.city) cityFacets.add(c.city);
    }

    res.json({
      success: true,
      data: {
        items: colleges.map((c) => {
          const cid = c._id.toString();
          const rec = recMap.get(cid);
          const latestStat =
            Array.isArray(c.placementStatsByYear) && c.placementStatsByYear.length
              ? [...c.placementStatsByYear].sort((a, b) => b.year - a.year)[0]
              : null;
          return {
            ...c,
            id: cid,
            location: c.location || [c.city, c.state].filter(Boolean).join(', '),
            recruitingCompaniesCount: rec?.companies?.length || 0,
            verifiedRecordsCount: rec?.recordsCount || 0,
            latestRecruitmentYear: rec?.latestYear || latestStat?.year || null,
            alumniExperiencesCount: expMap.get(cid) || 0,
            latestPlacementStat: latestStat,
            isShortlisted: shortlistedSet.has(cid),
          };
        }),
        pagination: buildPaginationMeta({ page, limit, total }),
        facets: {
          degrees: Array.from(degreeFacets).sort(),
          departments: Array.from(deptFacets).sort(),
          cities: Array.from(cityFacets).sort(),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// Compare 2-4 Colleges Side-by-Side
router.get('/compare', optionalAuth, async (req, res, next) => {
  try {
    const rawIds = String(req.query.ids || '')
      .split(',')
      .map((s) => s.trim())
      .filter((id) => mongoose.isValidObjectId(id))
      .slice(0, 4);

    if (rawIds.length < 2) {
      throw Errors.badRequest('Select at least 2 valid colleges to compare.');
    }

    const colleges = await College.find({ _id: { $in: rawIds }, isActive: true }).lean();
    const [records, expCounts] = await Promise.all([
      PlacementRecord.find({ collegeId: { $in: rawIds }, verificationStatus: 'VERIFIED' })
        .populate('companyId', 'name slug primaryCategory')
        .lean(),
      InterviewExperience.aggregate([
        {
          $match: {
            collegeId: { $in: rawIds.map((id) => new mongoose.Types.ObjectId(id)) },
            verificationStatus: 'approved',
          },
        },
        { $group: { _id: '$collegeId', count: { $sum: 1 } } },
      ]),
    ]);

    const expMap = new Map(expCounts.map((e) => [e._id.toString(), e.count]));
    const items = colleges.map((c) => {
      const cid = c._id.toString();
      const colRecords = records.filter((r) => r.collegeId.toString() === cid);
      const uniqueCompanies = Array.from(
        new Set(colRecords.map((r) => r.companyId?.name).filter(Boolean))
      );
      const latestStat =
        Array.isArray(c.placementStatsByYear) && c.placementStatsByYear.length
          ? [...c.placementStatsByYear].sort((a, b) => b.year - a.year)[0]
          : null;
      return {
        id: cid,
        name: c.name,
        code: c.code,
        location: c.location || [c.city, c.state].filter(Boolean).join(', '),
        collegeType: c.collegeType,
        website: c.website || '',
        establishedYear: c.establishedYear || null,
        accreditation: c.accreditation || 'Not Available',
        degreesOffered: c.degreesOffered || [],
        departmentsCount: c.departments?.length || 0,
        departments: c.departments || [],
        latestPlacementStat: latestStat,
        placementStatsByYear: (c.placementStatsByYear || []).sort((a, b) => b.year - a.year),
        recruitingCompaniesCount: uniqueCompanies.length,
        topRecruitingCompanies: uniqueCompanies.slice(0, 10),
        verifiedRecordsCount: colRecords.length,
        alumniExperiencesCount: expMap.get(cid) || 0,
        admissionInfo: c.admissionInfo || {},
      };
    });

    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
});

// Single College Discovery Profile
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw Errors.badRequest('Invalid college identifier.');
    }

    const college = await College.findOne({ _id: req.params.id, isActive: true }).lean();
    if (!college) {
      throw Errors.notFound('College not found.');
    }

    const [departments, placementRecords, alumniExperiences, alumniCount, studentCount] =
      await Promise.all([
        Department.find({ collegeId: college._id, isActive: true }).sort({ name: 1 }).lean(),
        PlacementRecord.find({
          collegeId: college._id,
          verificationStatus: 'VERIFIED',
          isSample: { $ne: true },
          dataClassification: { $nin: ['demo_data', 'rejected'] },
        })
          .populate('companyId', 'name slug primaryCategory industry domain website logoUrl')
          .populate('sourceDocumentId', 'title sourceUrl academicYear documentType originalFileName fileStoragePath')
          .sort({ recruitmentYear: -1, studentsSelected: -1 })
          .lean(),
        InterviewExperience.find({ collegeId: college._id, verificationStatus: 'approved' })
          .populate('authorId', 'name role department graduationYear currentCompany currentJobRole avatarUrl')
          .sort({ isVerifiedPost: -1, createdAt: -1 })
          .limit(20)
          .lean(),
        User.countDocuments({ collegeId: college._id, role: 'alumni', isActive: true }),
        User.countDocuments({ collegeId: college._id, role: 'student', isActive: true }),
      ]);

    const companyMap = new Map();
    for (const r of placementRecords) {
      const comp = r.companyId;
      if (!comp) continue;
      const cid = comp._id.toString();
      if (!companyMap.has(cid)) {
        companyMap.set(cid, {
          companyId: cid,
          name: comp.name,
          slug: comp.slug,
          category: comp.primaryCategory || comp.industry,
          domain: comp.domain,
          latestYear: r.recruitmentYear,
          totalSelected: r.studentsSelected || 0,
          roles: (r.roles || []).map((jr) => jr.title),
        });
      } else {
        const entry = companyMap.get(cid);
        entry.latestYear = Math.max(entry.latestYear, r.recruitmentYear);
        entry.totalSelected += r.studentsSelected || 0;
      }
    }

    const shortlistedSet = new Set(
      (req.user?.interestedCollegeIds || []).map((c) => (c._id || c).toString())
    );

    const mergedDepartments = departments.length
      ? departments.map((d) => ({
          id: d._id.toString(),
          name: d.name,
          code: d.code,
          degree: d.degree,
          seats: d.seats,
          hodName: d.hodName,
          description: d.description,
        }))
      : (college.departments || []).map((d, idx) => ({ id: `${college._id}-d-${idx}`, ...d }));

    res.json({
      success: true,
      data: {
        college: {
          ...college,
          id: college._id.toString(),
          location: college.location || [college.city, college.state].filter(Boolean).join(', '),
          placementStatsByYear: [...(college.placementStatsByYear || [])].sort(
            (a, b) => b.year - a.year
          ),
          isShortlisted: shortlistedSet.has(college._id.toString()),
          communityCounts: { students: studentCount, alumni: alumniCount },
        },
        departments: mergedDepartments,
        recruitingCompanies: Array.from(companyMap.values()),
        placementRecords: placementRecords.map((r) => ({
          id: r._id.toString(),
          company: r.companyId
            ? {
                id: r.companyId._id.toString(),
                name: r.companyId.name,
                slug: r.companyId.slug,
                category: r.companyId.primaryCategory || r.companyId.industry,
                domain: r.companyId.domain,
              }
            : null,
          recruitmentYear: r.recruitmentYear,
          academicYear: r.academicYear,
          eligibleBranches: r.eligibleBranches || [],
          studentsEligible: r.studentsEligible,
          studentsRegistered: r.studentsRegistered,
          studentsAppeared: r.studentsAppeared,
          studentsShortlisted: r.studentsShortlisted,
          studentsSelected: r.studentsSelected ?? null,
          offersIssued: r.offersIssued ?? null,
          studentsPlaced: r.studentsPlaced ?? null,
          recruitmentType: r.recruitmentType || 'on_campus',
          roles: r.roles || [],
          packageSummary: r.packageSummary || null,
          rounds: r.rounds || [],
          dataClassification: r.dataClassification || 'officially_verified',
          verificationStatus: r.verificationStatus,
          sourceDocument: r.sourceDocumentId || null,
        })),
        alumniExperiences: alumniExperiences.map((exp) => ({
          id: exp._id.toString(),
          companyName: exp.companyName,
          role: exp.role,
          year: exp.year,
          difficulty: exp.difficulty,
          outcome: exp.outcome,
          roundsSummary: exp.roundsSummary || [],
          questionsAsked: exp.questionsAsked || [],
          technicalQuestions: exp.technicalQuestions || [],
          codingProblems: exp.codingProblems || [],
          topicsCovered: exp.topicsCovered || [],
          tips: exp.tips || '',
          isVerifiedAlumni: Boolean(exp.isVerifiedPost && exp.authorId?.role === 'alumni'),
          authorName: exp.isAnonymous ? 'Anonymous Alumni' : exp.authorId?.name || 'Campus Member',
          authorRole: exp.authorId?.currentJobRole || exp.authorId?.role || 'student',
          authorCompany: exp.authorId?.currentCompany || '',
          graduationYear: exp.authorId?.graduationYear || exp.graduationYear || null,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/shortlist', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw Errors.badRequest('Invalid college identifier.');
    }
    const college = await College.findOne({ _id: req.params.id, isActive: true }).select('_id name');
    if (!college) {
      throw Errors.notFound('College not found.');
    }

    const currentIds = (req.user.interestedCollegeIds || []).map((c) => (c._id || c).toString());
    const targetId = college._id.toString();
    const exists = currentIds.includes(targetId);

    if (exists) {
      await User.updateOne({ _id: req.user._id }, { $pull: { interestedCollegeIds: college._id } });
    } else {
      await User.updateOne(
        { _id: req.user._id },
        { $addToSet: { interestedCollegeIds: college._id } }
      );
    }

    res.json({
      success: true,
      data: {
        shortlisted: !exists,
        collegeId: targetId,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
