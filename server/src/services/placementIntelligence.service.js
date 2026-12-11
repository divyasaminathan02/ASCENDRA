import mongoose from 'mongoose';
import {
  College,
  Company,
  Department,
  PLACEMENT_DATA_CLASSIFICATIONS,
  PlacementRecord,
  RECRUITMENT_TYPES,
} from '../models/index.js';
import { escapeRegex } from '../utils/regex.js';

export const NOT_AVAILABLE_LABEL = 'Not Available';

export const GENUINE_PLACEMENT_FILTER = {
  isSample: { $ne: true },
  dataClassification: { $nin: ['demo_data', 'rejected'] },
  verificationStatus: 'VERIFIED',
};

export function serializePlacementRecord(r) {
  if (!r) return null;
  const company = r.companyId && typeof r.companyId === 'object' && r.companyId.name ? r.companyId : null;
  const college = r.collegeId && typeof r.collegeId === 'object' && r.collegeId.name ? r.collegeId : null;
  const sourceDoc =
    r.sourceDocumentId && typeof r.sourceDocumentId === 'object' && r.sourceDocumentId.title
      ? r.sourceDocumentId
      : null;

  return {
    id: r._id?.toString ? r._id.toString() : String(r.id || ''),
    recruitmentYear: r.recruitmentYear,
    academicYear: r.academicYear,
    recruitmentType: r.recruitmentType || 'on_campus',
    employmentType: r.employmentType || 'Full Time',
    jobDescription: r.jobDescription || '',
    jobLocations: r.jobLocations || [],
    department: r.department || '',
    eligibleDegrees: r.eligibleDegrees || [],
    eligibleDepartments:
      r.eligibleDepartments?.length ? r.eligibleDepartments : r.eligibleBranches || [],
    eligibleBranches: r.eligibleBranches?.length ? r.eligibleBranches : r.eligibleDepartments || [],
    recruiterListed: Boolean(r.recruiterListed),
    campusDriveConfirmed: Boolean(r.campusDriveConfirmed),
    studentsEligible: r.studentsEligible ?? null,
    studentsRegistered: r.studentsRegistered ?? null,
    studentsAppeared: r.studentsAppeared ?? null,
    studentsShortlisted: r.studentsShortlisted ?? null,
    studentsSelected: r.studentsSelected ?? null,
    offersIssued: r.offersIssued ?? null,
    studentsPlaced: r.studentsPlaced ?? null,
    eligibility: {
      minCgpa: r.eligibility?.minCgpa ?? null,
      maxBacklogs: r.eligibility?.maxBacklogs ?? null,
      backlogPolicy: r.eligibility?.backlogPolicy || '',
      graduationYears: r.eligibility?.graduationYears || [],
      requiredSkills: r.eligibility?.requiredSkills || [],
      otherConditions: r.eligibility?.otherConditions || '',
    },
    roles: r.roles || [],
    packageSummary: r.packageSummary || { compensationType: 'unspecified' },
    rounds: [...(r.rounds || [])].sort((a, b) => (a.order || 0) - (b.order || 0)),
    selectionProcessSummary: r.selectionProcessSummary || '',
    sourceName: r.sourceName || sourceDoc?.title || '',
    sourceUrl: r.sourceUrl || sourceDoc?.sourceUrl || '',
    sourcePublicationDate: r.sourcePublicationDate || sourceDoc?.publicationDate || null,
    sourceDocumentId: sourceDoc ? sourceDoc._id?.toString() : r.sourceDocumentId?.toString() || null,
    sourceDocument: sourceDoc
      ? {
          id: sourceDoc._id.toString(),
          title: sourceDoc.title,
          documentType: sourceDoc.documentType,
          sourceUrl: sourceDoc.sourceUrl || '',
          hasUploadedFile: Boolean(sourceDoc.originalFileName && sourceDoc.fileStoragePath),
          originalFileName: sourceDoc.originalFileName || '',
          academicYear: sourceDoc.academicYear || '',
          publicationDate: sourceDoc.publicationDate || null,
          publisher: sourceDoc.publisher || '',
          verificationStatus: sourceDoc.verificationStatus,
          lastVerifiedAt: sourceDoc.lastVerifiedAt || null,
        }
      : null,
    dataClassification:
      r.dataClassification || (r.isSample ? 'demo_data' : r.verificationStatus === 'VERIFIED' ? 'officially_verified' : 'source_imported'),
    verificationStatus: r.verificationStatus || 'PENDING',
    lastVerifiedAt: r.lastVerifiedAt || null,
    verificationNotes: r.verificationNotes || '',
    submittedBy:
      r.submittedBy && typeof r.submittedBy === 'object'
        ? { id: r.submittedBy._id?.toString(), name: r.submittedBy.name, role: r.submittedBy.role }
        : r.submittedBy?.toString() || null,
    verifiedBy:
      r.verifiedBy && typeof r.verifiedBy === 'object'
        ? { id: r.verifiedBy._id?.toString(), name: r.verifiedBy.name, role: r.verifiedBy.role }
        : r.verifiedBy?.toString() || null,
    revisionHistory: (r.revisionHistory || []).map((rev) => ({
      updatedAt: rev.updatedAt,
      actorRole: rev.actorRole || '',
      summary: rev.summary || '',
    })),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    company: company
      ? {
          id: company._id.toString(),
          name: company.name,
          slug: company.slug || '',
          domain: company.domain || '',
          website: company.website || '',
          logoUrl: company.logoUrl || '',
          industry: company.industry || company.primaryCategory || '',
          primaryCategory: company.primaryCategory || company.industry || '',
        }
      : null,
    college: college
      ? {
          id: college._id.toString(),
          name: college.name,
          code: college.code || '',
          universityAffiliation: college.universityAffiliation || '',
          collegeType: college.collegeType || '',
          city: college.city || '',
          state: college.state || '',
          location: college.location || [college.city, college.state].filter(Boolean).join(', '),
          website: college.website || '',
          placementPortalUrl: college.placementPortalUrl || '',
          officialReportsUrl: college.officialReportsUrl || '',
        }
      : null,
  };
}

function extractCtcValuesFromRecord(record) {
  const values = [];
  const collectPkg = (pkg) => {
    if (!pkg || pkg.compensationType === 'monthly_stipend' || pkg.packagePeriod === 'monthly') {
      return;
    }
    if (typeof pkg.maxCtc === 'number' && pkg.maxCtc > 0) values.push(pkg.maxCtc);
    if (typeof pkg.minCtc === 'number' && pkg.minCtc > 0) values.push(pkg.minCtc);
    if (typeof pkg.fixedPay === 'number' && pkg.fixedPay > 0) values.push(pkg.fixedPay);
  };
  collectPkg(record.packageSummary);
  for (const role of record.roles || []) {
    collectPkg(role.packageDetails);
  }
  return values;
}

function computeMedian(sortedNums) {
  if (!sortedNums.length) return null;
  const mid = Math.floor(sortedNums.length / 2);
  if (sortedNums.length % 2 === 1) return Number(sortedNums[mid].toFixed(2));
  return Number(((sortedNums[mid - 1] + sortedNums[mid]) / 2).toFixed(2));
}

export async function getCollegeAvailableYears(college) {
  if (!college || college.isSample || college.dataOrigin === 'demo_data') {
    return [];
  }

  const recordYearsRaw = await PlacementRecord.aggregate([
    { $match: { collegeId: college._id, ...GENUINE_PLACEMENT_FILTER } },
    {
      $group: {
        _id: '$recruitmentYear',
        academicYear: { $first: '$academicYear' },
        recordsCount: { $sum: 1 },
      },
    },
    { $sort: { _id: -1 } },
  ]);

  const byYear = new Map();
  for (const row of recordYearsRaw) {
    byYear.set(row._id, {
      year: row._id,
      academicYear: row.academicYear || `${row._id - 1}-${row._id}`,
      recordsCount: row.recordsCount,
      hasYearlySummary: false,
    });
  }

  for (const stat of college.placementStatsByYear || []) {
    if (stat.verificationStatus === 'REJECTED') continue;
    const existing = byYear.get(stat.year);
    if (existing) {
      existing.hasYearlySummary = true;
      if (stat.academicYear) existing.academicYear = stat.academicYear;
    } else {
      byYear.set(stat.year, {
        year: stat.year,
        academicYear: stat.academicYear || `${stat.year - 1}-${stat.year}`,
        recordsCount: 0,
        hasYearlySummary: true,
      });
    }
  }

  return Array.from(byYear.values()).sort((a, b) => b.year - a.year);
}

export async function buildCollegePlacementIntelligence(
  collegeId,
  { year = null, department = '', recruitmentType = '', search = '', page = 1, limit = 25 } = {}
) {
  if (!mongoose.isValidObjectId(collegeId)) return null;
  const college = await College.findOne({ _id: collegeId, isActive: true }).lean();
  if (!college) return null;

  // Demo college placement statistics are never presented as genuine college placement intelligence
  if (college.isSample || college.dataOrigin === 'demo_data') {
    return {
      college: {
        id: college._id.toString(),
        name: college.name,
        code: college.code,
        isDemoExcluded: true,
      },
      isDemoExcluded: true,
      availableYears: [],
      selectedYear: null,
      overview: null,
      departmentStats: [],
      companyRecords: [],
      companyRecordsTotal: 0,
      trends: {
        hasSufficientYearlyData: false,
        yearlyTrends: [],
        departmentChart: [],
        recruitmentTypeSplit: [],
        industryDistribution: [],
      },
    };
  }

  const availableYears = await getCollegeAvailableYears(college);
  const numericYear = year && year !== 'all' ? Number(year) : availableYears[0]?.year || null;

  // Strictly scope yearly records & overview to a single academic year (never mix years)
  const allVerifiedRecords = await PlacementRecord.find({
    collegeId: college._id,
    ...GENUINE_PLACEMENT_FILTER,
  })
    .populate('companyId', 'name slug domain website logoUrl industry primaryCategory')
    .populate(
      'sourceDocumentId',
      'title documentType sourceUrl academicYear publicationDate publisher verificationStatus lastVerifiedAt originalFileName fileStoragePath'
    )
    .sort({ recruitmentYear: -1, studentsSelected: -1, createdAt: -1 })
    .lean();

  const recordsForYear = numericYear
    ? allVerifiedRecords.filter((r) => r.recruitmentYear === numericYear)
    : allVerifiedRecords;

  const statForYear = numericYear
    ? (college.placementStatsByYear || []).find(
        (s) => s.year === numericYear && s.verificationStatus !== 'REJECTED'
      ) || null
    : null;

  // Apply company/department/type filters on the year-scoped company recruitment table
  let filteredRecords = recordsForYear;
  if (department && department !== 'all') {
    const depRx = new RegExp(escapeRegex(department), 'i');
    filteredRecords = filteredRecords.filter(
      (r) =>
        depRx.test(r.department || '') ||
        (r.eligibleDepartments || r.eligibleBranches || []).some((b) => depRx.test(b))
    );
  }
  if (recruitmentType && recruitmentType !== 'all') {
    filteredRecords = filteredRecords.filter((r) => (r.recruitmentType || 'on_campus') === recruitmentType);
  }
  if (search) {
    const qRx = new RegExp(escapeRegex(search), 'i');
    filteredRecords = filteredRecords.filter(
      (r) =>
        qRx.test(r.companyId?.name || '') ||
        (r.roles || []).some((role) => qRx.test(role.title || '')) ||
        qRx.test(r.department || '')
    );
  }

  const ctcValues = recordsForYear.flatMap(extractCtcValuesFromRecord).sort((a, b) => a - b);
  const documentedPlacedSum = recordsForYear.some((r) => typeof r.studentsPlaced === 'number')
    ? recordsForYear.reduce((sum, r) => sum + (r.studentsPlaced || 0), 0)
    : null;
  const documentedOffersSum = recordsForYear.some((r) => typeof r.offersIssued === 'number')
    ? recordsForYear.reduce((sum, r) => sum + (r.offersIssued || 0), 0)
    : null;

  const uniqueCompaniesForYear = new Set(
    recordsForYear.map((r) => r.companyId?._id?.toString()).filter(Boolean)
  ).size;

  const highestFromRecords = ctcValues.length ? Math.max(...ctcValues) : null;
  const avgFromRecords = ctcValues.length
    ? Number((ctcValues.reduce((s, v) => s + v, 0) / ctcValues.length).toFixed(2))
    : null;
  const medianFromRecords = computeMedian(ctcValues);

  const selectedYearMeta = availableYears.find((y) => y.year === numericYear) || null;
  const overview = numericYear
    ? {
        recruitmentYear: numericYear,
        academicYear: statForYear?.academicYear || selectedYearMeta?.academicYear || `${numericYear - 1}-${numericYear}`,
        totalStudentsPlaced: statForYear?.studentsPlaced ?? documentedPlacedSum ?? null,
        totalCompaniesRecruited: statForYear?.participatingCompanies ?? (uniqueCompaniesForYear || null),
        documentedCompanyRecordsCount: recordsForYear.length,
        highestPackageLpa: statForYear?.highestPackageLpa ?? highestFromRecords ?? null,
        averagePackageLpa: statForYear?.averagePackageLpa ?? avgFromRecords ?? null,
        medianPackageLpa: statForYear?.medianPackageLpa ?? medianFromRecords ?? null,
        placementPercentage:
          statForYear?.placementPercentage ??
          (statForYear?.studentsPlaced != null && statForYear?.eligibleStudents > 0
            ? Number(((statForYear.studentsPlaced / statForYear.eligibleStudents) * 100).toFixed(1))
            : null),
        totalOffers: statForYear?.totalOffers ?? documentedOffersSum ?? null,
        eligibleStudents: statForYear?.eligibleStudents ?? null,
        sourceName: statForYear?.sourceName || recordsForYear[0]?.sourceName || college.name,
        sourceUrl:
          statForYear?.sourceUrl ||
          recordsForYear[0]?.sourceUrl ||
          college.officialReportsUrl ||
          college.placementPortalUrl ||
          '',
      }
    : null;

  // Department-wise placements strictly from official department stats & year records
  const departmentsColl = await Department.find({ collegeId: college._id, isActive: true })
    .select('name code degree')
    .lean();
  const knownDepartmentNames = new Map();
  for (const d of [...departmentsColl, ...(college.departments || [])]) {
    if (d.name) knownDepartmentNames.set(d.name.toLowerCase(), d.name);
  }

  const deptStatMap = new Map();
  for (const ds of statForYear?.departmentStats || []) {
    deptStatMap.set(ds.department.toLowerCase(), {
      department: ds.department,
      degree: ds.degree || '',
      eligibleStudents: ds.eligibleStudents ?? null,
      studentsPlaced: ds.studentsPlaced ?? null,
      totalOffers: ds.totalOffers ?? null,
      placementPercentage:
        ds.placementPercentage ??
        (ds.studentsPlaced != null && ds.eligibleStudents > 0
          ? Number(((ds.studentsPlaced / ds.eligibleStudents) * 100).toFixed(1))
          : null),
      highestPackageLpa: ds.highestPackageLpa ?? null,
      averagePackageLpa: ds.averagePackageLpa ?? null,
      medianPackageLpa: ds.medianPackageLpa ?? null,
      recruitingCompaniesCount: ds.recruitingCompaniesCount ?? null,
      companies: [],
      sourceUrl: ds.sourceUrl || overview?.sourceUrl || '',
    });
  }

  for (const rec of recordsForYear) {
    const recBranches = Array.from(
      new Set([
        ...(rec.department ? [rec.department] : []),
        ...(rec.eligibleDepartments || rec.eligibleBranches || []),
      ].filter(Boolean))
    );
    const recCtc = extractCtcValuesFromRecord(rec);
    for (const branchRaw of recBranches) {
      const key = branchRaw.toLowerCase();
      const canonical = knownDepartmentNames.get(key) || branchRaw;
      const existing = deptStatMap.get(key) || {
        department: canonical,
        degree: '',
        eligibleStudents: null,
        studentsPlaced: null,
        totalOffers: null,
        placementPercentage: null,
        highestPackageLpa: null,
        averagePackageLpa: null,
        medianPackageLpa: null,
        recruitingCompaniesCount: 0,
        companies: [],
        _ctcList: [],
        _companyIds: new Set(),
        sourceUrl: rec.sourceUrl || '',
      };
      if (!existing._companyIds) existing._companyIds = new Set();
      if (!existing._ctcList) existing._ctcList = [];
      if (rec.companyId?._id) {
        const cid = rec.companyId._id.toString();
        if (!existing._companyIds.has(cid)) {
          existing._companyIds.add(cid);
          existing.companies.push({
            id: cid,
            name: rec.companyId.name,
            slug: rec.companyId.slug,
            domain: rec.companyId.domain,
          });
        }
      }
      if (recCtc.length) existing._ctcList.push(...recCtc);
      deptStatMap.set(key, existing);
    }
  }

  const departmentStats = Array.from(deptStatMap.values())
    .map((entry) => {
      const ctc = entry._ctcList || [];
      const derivedHigh = ctc.length ? Math.max(...ctc) : null;
      const derivedAvg = ctc.length
        ? Number((ctc.reduce((s, v) => s + v, 0) / ctc.length).toFixed(2))
        : null;
      return {
        department: entry.department,
        degree: entry.degree,
        eligibleStudents: entry.eligibleStudents,
        studentsPlaced: entry.studentsPlaced,
        totalOffers: entry.totalOffers,
        placementPercentage: entry.placementPercentage,
        highestPackageLpa: entry.highestPackageLpa ?? derivedHigh,
        averagePackageLpa: entry.averagePackageLpa ?? derivedAvg,
        medianPackageLpa: entry.medianPackageLpa ?? null,
        recruitingCompaniesCount:
          entry.recruitingCompaniesCount ?? (entry._companyIds ? entry._companyIds.size : 0),
        companies: entry.companies.slice(0, 12),
        sourceUrl: entry.sourceUrl,
      };
    })
    .sort((a, b) => (b.recruitingCompaniesCount || 0) - (a.recruitingCompaniesCount || 0));

  // Yearly comparison trends (only using actual years present in DB)
  const yearlyTrends = availableYears
    .map((yMeta) => {
      const recs = allVerifiedRecords.filter((r) => r.recruitmentYear === yMeta.year);
      const st = (college.placementStatsByYear || []).find(
        (s) => s.year === yMeta.year && s.verificationStatus !== 'REJECTED'
      );
      const yCtc = recs.flatMap(extractCtcValuesFromRecord);
      return {
        year: yMeta.year,
        academicYear: yMeta.academicYear,
        companiesCount:
          st?.participatingCompanies ??
          new Set(recs.map((r) => r.companyId?._id?.toString()).filter(Boolean)).size,
        recordsCount: recs.length,
        studentsPlaced: st?.studentsPlaced ?? null,
        totalOffers: st?.totalOffers ?? null,
        averagePackageLpa:
          st?.averagePackageLpa ??
          (yCtc.length ? Number((yCtc.reduce((s, v) => s + v, 0) / yCtc.length).toFixed(2)) : null),
        highestPackageLpa: st?.highestPackageLpa ?? (yCtc.length ? Math.max(...yCtc) : null),
      };
    })
    .sort((a, b) => a.year - b.year);

  const typeCounts = new Map();
  const industryCounts = new Map();
  for (const rec of recordsForYear) {
    const tKey = rec.recruitmentType || 'on_campus';
    typeCounts.set(tKey, (typeCounts.get(tKey) || 0) + 1);
    const ind = rec.companyId?.primaryCategory || rec.companyId?.industry || 'Technology';
    industryCounts.set(ind, (industryCounts.get(ind) || 0) + 1);
  }

  const start = (Math.max(1, Number(page) || 1) - 1) * Math.max(1, Number(limit) || 25);
  const pagedRecords = filteredRecords.slice(start, start + Math.max(1, Number(limit) || 25));

  return {
    college: {
      id: college._id.toString(),
      name: college.name,
      code: college.code,
      universityAffiliation: college.universityAffiliation || '',
      collegeType: college.collegeType || '',
      location: college.location || [college.city, college.state].filter(Boolean).join(', '),
      website: college.website || '',
      placementPortalUrl: college.placementPortalUrl || '',
      officialReportsUrl: college.officialReportsUrl || '',
    },
    isDemoExcluded: false,
    availableYears,
    selectedYear: numericYear,
    overview,
    departmentStats,
    companyRecords: pagedRecords.map(serializePlacementRecord),
    companyRecordsTotal: filteredRecords.length,
    trends: {
      hasSufficientYearlyData: yearlyTrends.length >= 2,
      hasSufficientDepartmentData: departmentStats.filter((d) => d.studentsPlaced != null || d.recruitingCompaniesCount > 0).length >= 2,
      hasSufficientCompanyData: recordsForYear.length >= 2,
      academicYear: overview?.academicYear || null,
      underlyingRecordsCount: recordsForYear.length,
      yearlyTrends,
      departmentChart: departmentStats
        .filter((d) => d.studentsPlaced != null || d.recruitingCompaniesCount > 0)
        .slice(0, 10),
      recruitmentTypeSplit: Array.from(typeCounts.entries()).map(([type, count]) => ({
        type,
        label: type.replace(/_/g, ' '),
        count,
      })),
      industryDistribution: Array.from(industryCounts.entries())
        .map(([industry, count]) => ({ industry, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    },
  };
}

export async function queryCompanyCollegePlacements(
  companyId,
  { state = '', collegeId = '', year = '', department = '', role = '', recruitmentType = '' } = {}
) {
  if (!mongoose.isValidObjectId(companyId)) return null;

  const baseFilter = {
    companyId: new mongoose.Types.ObjectId(companyId),
    ...GENUINE_PLACEMENT_FILTER,
  };
  if (collegeId && collegeId !== 'all' && mongoose.isValidObjectId(collegeId)) {
    baseFilter.collegeId = new mongoose.Types.ObjectId(collegeId);
  }
  if (year && year !== 'all') {
    baseFilter.recruitmentYear = Number(year);
  }
  if (recruitmentType && recruitmentType !== 'all' && RECRUITMENT_TYPES.includes(recruitmentType)) {
    baseFilter.recruitmentType = recruitmentType;
  }

  const allVerified = await PlacementRecord.find({
    companyId: new mongoose.Types.ObjectId(companyId),
    ...GENUINE_PLACEMENT_FILTER,
  })
    .populate(
      'collegeId',
      'name code universityAffiliation collegeType city state location website placementPortalUrl officialReportsUrl isSample dataOrigin'
    )
    .populate(
      'sourceDocumentId',
      'title documentType sourceUrl publicationDate academicYear publisher verificationStatus lastVerifiedAt originalFileName fileStoragePath'
    )
    .sort({ recruitmentYear: -1, createdAt: -1 })
    .lean();

  // Strictly exclude demo colleges
  const nonDemoAll = allVerified.filter(
    (r) => r.collegeId && !r.collegeId.isSample && r.collegeId.dataOrigin !== 'demo_data'
  );

  let filtered = nonDemoAll;
  if (collegeId && collegeId !== 'all') {
    filtered = filtered.filter((r) => r.collegeId._id.toString() === String(collegeId));
  }
  if (year && year !== 'all') {
    filtered = filtered.filter((r) => r.recruitmentYear === Number(year));
  }
  if (recruitmentType && recruitmentType !== 'all') {
    filtered = filtered.filter((r) => (r.recruitmentType || 'on_campus') === recruitmentType);
  }
  if (state && state !== 'all') {
    const stRx = new RegExp(`^${escapeRegex(state)}$`, 'i');
    filtered = filtered.filter((r) => stRx.test(r.collegeId.state || ''));
  }
  if (department && department !== 'all') {
    const depRx = new RegExp(escapeRegex(department), 'i');
    filtered = filtered.filter(
      (r) =>
        depRx.test(r.department || '') ||
        (r.eligibleDepartments || r.eligibleBranches || []).some((b) => depRx.test(b))
    );
  }
  if (role && role !== 'all') {
    const roleRx = new RegExp(escapeRegex(role), 'i');
    filtered = filtered.filter((r) => (r.roles || []).some((jr) => roleRx.test(jr.title || '')));
  }

  const facets = {
    states: Array.from(new Set(nonDemoAll.map((r) => r.collegeId.state).filter(Boolean))).sort(),
    colleges: Array.from(
      new Map(
        nonDemoAll.map((r) => [
          r.collegeId._id.toString(),
          {
            id: r.collegeId._id.toString(),
            name: r.collegeId.name,
            state: r.collegeId.state || '',
          },
        ])
      ).values()
    ).sort((a, b) => a.name.localeCompare(b.name)),
    years: Array.from(new Set(nonDemoAll.map((r) => r.recruitmentYear))).sort((a, b) => b - a),
    departments: Array.from(
      new Set(
        nonDemoAll.flatMap((r) => [
          ...(r.department ? [r.department] : []),
          ...(r.eligibleDepartments || r.eligibleBranches || []),
        ])
      )
    )
      .filter(Boolean)
      .sort(),
    roles: Array.from(
      new Set(nonDemoAll.flatMap((r) => (r.roles || []).map((jr) => jr.title).filter(Boolean)))
    ).sort(),
    recruitmentTypes: Array.from(
      new Set(nonDemoAll.map((r) => r.recruitmentType || 'on_campus'))
    ).sort(),
  };

  return {
    records: filtered.map(serializePlacementRecord),
    totalVerifiedColleges: facets.colleges.length,
    facets,
  };
}

export function buildRevisionSnapshot(record) {
  return {
    recruitmentType: record.recruitmentType,
    department: record.department,
    eligibleDepartments: record.eligibleDepartments || record.eligibleBranches || [],
    studentsEligible: record.studentsEligible,
    studentsAppeared: record.studentsAppeared,
    studentsSelected: record.studentsSelected,
    offersIssued: record.offersIssued,
    studentsPlaced: record.studentsPlaced,
    packageSummary: record.packageSummary,
    roles: record.roles,
    rounds: record.rounds,
    verificationStatus: record.verificationStatus,
    dataClassification: record.dataClassification,
    sourceUrl: record.sourceUrl,
  };
}

export { PLACEMENT_DATA_CLASSIFICATIONS, RECRUITMENT_TYPES, Company };
