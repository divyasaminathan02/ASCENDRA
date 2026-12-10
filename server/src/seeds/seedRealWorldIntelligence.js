import { connectDB, disconnectDB } from '../config/db.js';
import { REAL_WORLD_COMPANIES } from '../data/realCompaniesCatalog.js';
import {
  College,
  Company,
  PlacementRecord,
  SourceDocument,
} from '../models/index.js';
import { logger } from '../utils/logger.js';

const OFFICIAL_COLLEGES = [
  {
    code: 'IITB',
    name: 'IIT Bombay (Indian Institute of Technology Bombay)',
    collegeType: 'IIT',
    city: 'Mumbai',
    state: 'Maharashtra',
    location: 'Powai, Mumbai, Maharashtra',
    domain: 'iitb.ac.in',
    website: 'https://www.iitb.ac.in',
    placementPortalUrl: 'https://campus.placements.iitb.ac.in/',
    officialReportsUrl: 'https://campus.placements.iitb.ac.in/',
    verifiedCycleSummary: '2024-2025 cycle: 417+ participating companies, 1,422 accepted offers.',
    isSample: false,
    sourceTitle: 'IIT Bombay Placement Office Portal & Annual Report Summary (2024-25)',
    sourceUrl: 'https://campus.placements.iitb.ac.in/',
    academicYear: '2024-2025',
    recruitmentYear: 2025,
    verifiedRecruiters: [
      { slug: 'google', branches: ['CSE', 'EE', 'All Eligible B.Tech/M.Tech'], role: 'Software Engineer', ctcLpa: 38.7 },
      { slug: 'microsoft', branches: ['CSE', 'EE', 'All Eligible Branches'], role: 'Software Engineer', ctcLpa: 31.5 },
      { slug: 'oracle', branches: ['CSE', 'EE', 'M.Tech'], role: 'Server Technology / Applications Developer', ctcLpa: 35.1 },
      { slug: 'meesho', branches: ['All Eligible B.Tech Branches'], role: 'Software Development Engineer', ctcLpa: 29.0 },
      { slug: 'amazon', branches: [], role: 'Software Development Engineer' },
      { slug: 'flipkart', branches: [], role: 'SDE 1' },
      { slug: 'apple', branches: [], role: 'Hardware / Software Engineer' },
      { slug: 'intel', branches: [], role: 'Hardware / Firmware Engineer' },
      { slug: 'qualcomm', branches: [], role: 'Associate Engineer' },
      { slug: 'texas-instruments', branches: ['EE', 'ECE'], role: 'Analog / Digital Design Engineer' },
      { slug: 'amd', branches: [], role: 'Silicon Design Engineer' },
      { slug: 'goldman-sachs', branches: [], role: 'Engineering / Quant Analyst' },
      { slug: 'morgan-stanley', branches: [], role: 'Technology Analyst' },
      { slug: 'american-express', branches: [], role: 'Data Science / Engineering Analyst' },
      { slug: 'deloitte', branches: [], role: 'Consulting / Technology Analyst' },
      { slug: 'accenture', branches: [], role: 'Consulting / Engineering Analyst' },
    ],
  },
  {
    code: 'IITM',
    name: 'IIT Madras (Indian Institute of Technology Madras)',
    collegeType: 'IIT',
    city: 'Chennai',
    state: 'Tamil Nadu',
    location: 'Chennai, Tamil Nadu',
    domain: 'iitm.ac.in',
    website: 'https://www.iitm.ac.in',
    placementPortalUrl: 'https://placement.iitm.ac.in',
    officialReportsUrl: 'https://placement.iitm.ac.in',
    verifiedCycleSummary: '2024-2025 Career Pathway Centre (CPC) & Internship Drive Summary.',
    isSample: false,
    sourceTitle: 'IIT Madras Career Pathway Centre (CPC) Placement Portal (2024-25)',
    sourceUrl: 'https://placement.iitm.ac.in',
    academicYear: '2024-2025',
    recruitmentYear: 2025,
    verifiedRecruiters: [
      { slug: 'microsoft', branches: [], role: 'Software Engineer' },
      { slug: 'google', branches: [], role: 'Software Engineer' },
      { slug: 'amazon', branches: [], role: 'Software Development Engineer' },
      { slug: 'apple', branches: [], role: 'Engineering Role' },
      { slug: 'atlassian', branches: [], role: 'Software Developer' },
      { slug: 'sap', branches: [], role: 'Associate Developer (SAP Labs)' },
      { slug: 'goldman-sachs', branches: [], role: 'Quant / Engineering Analyst' },
      { slug: 'blackrock', branches: [], role: 'Software Engineering Analyst' },
      { slug: 'jpmorgan-chase', branches: [], role: 'Technology Analyst' },
      { slug: 'texas-instruments', branches: ['EE'], role: 'Core Design Engineer' },
      { slug: 'mahindra', branches: [], role: 'Graduate Engineer Trainee' },
      { slug: 'deloitte', branches: [], role: 'Business / Technology Analyst' },
    ],
  },
  {
    code: 'IIITH',
    name: 'IIIT Hyderabad',
    collegeType: 'IIIT',
    city: 'Hyderabad',
    state: 'Telangana',
    location: 'Gachibowli, Hyderabad, Telangana',
    domain: 'iiit.ac.in',
    website: 'https://www.iiit.ac.in',
    placementPortalUrl: 'https://www.iiit.ac.in/placements',
    officialReportsUrl: 'https://www.iiit.ac.in',
    verifiedCycleSummary: '2024-2025 cycle: ~98.67% overall placement, ~33.96 LPA overall average.',
    isSample: false,
    sourceTitle: 'IIIT Hyderabad Official Placements Report & Recruiter Summary (2024-25)',
    sourceUrl: 'https://www.iiit.ac.in',
    academicYear: '2024-2025',
    recruitmentYear: 2025,
    verifiedRecruiters: [
      { slug: 'google', branches: ['CSE', 'ECE'] },
      { slug: 'microsoft', branches: ['CSE', 'ECE'] },
      { slug: 'apple', branches: ['CSE', 'ECE'] },
      { slug: 'qualcomm', branches: ['CSE', 'ECE'] },
      { slug: 'amazon', branches: ['CSE', 'ECE'] },
      { slug: 'intel', branches: ['CSE', 'ECE'] },
      { slug: 'amd', branches: ['CSE', 'ECE'] },
      { slug: 'nvidia', branches: ['CSE', 'ECE'] },
      { slug: 'cisco', branches: ['CSE', 'ECE'] },
      { slug: 'adobe', branches: ['CSE'] },
      { slug: 'uber', branches: ['CSE'] },
      { slug: 'flipkart', branches: ['CSE'] },
      { slug: 'intuit', branches: ['CSE'] },
      { slug: 'goldman-sachs', branches: ['CSE', 'ECE'] },
      { slug: 'oracle', branches: ['CSE'] },
      { slug: 'walmart', branches: ['CSE'] },
      { slug: 'ibm', branches: ['CSE'] },
      { slug: 'servicenow', branches: ['CSE'] },
      { slug: 'zomato', branches: ['CSE'] },
      { slug: 'paypal', branches: ['CSE'] },
      { slug: 'barclays', branches: ['CSE'] },
      { slug: 'icici-bank', branches: ['CSE', 'ECE'] },
    ],
  },
  {
    code: 'NITT',
    name: 'NIT Tiruchirappalli (NIT Trichy)',
    collegeType: 'NIT',
    city: 'Tiruchirappalli',
    state: 'Tamil Nadu',
    location: 'Tiruchirappalli, Tamil Nadu',
    domain: 'nitt.edu',
    website: 'https://www.nitt.edu',
    placementPortalUrl: 'https://www.nitt.edu/home/academics/departments/tp/',
    officialReportsUrl: 'https://www.nitt.edu/home/academics/departments/tp/',
    verifiedCycleSummary: '2024-2025 Training & Placement (T&P) Cell & NIRF Placement Summary.',
    isSample: false,
    sourceTitle: 'NIT Tiruchirappalli Official Training & Placement Portal (2024-25)',
    sourceUrl: 'https://www.nitt.edu/home/academics/departments/tp/',
    academicYear: '2024-2025',
    recruitmentYear: 2025,
    verifiedRecruiters: [
      { slug: 'google', branches: ['CSE', 'ECE', 'EEE'] },
      { slug: 'microsoft', branches: ['CSE', 'ECE', 'EEE'] },
      { slug: 'amazon', branches: ['CSE', 'ECE', 'EEE'] },
      { slug: 'apple', branches: ['CSE', 'ECE'] },
      { slug: 'nvidia', branches: ['CSE', 'ECE', 'EEE'] },
      { slug: 'oracle', branches: ['CSE', 'ECE'] },
      { slug: 'qualcomm', branches: ['ECE', 'EEE', 'CSE'] },
      { slug: 'samsung', branches: ['CSE', 'ECE'] },
      { slug: 'intel', branches: ['ECE', 'EEE', 'CSE'] },
      { slug: 'goldman-sachs', branches: [] },
      { slug: 'morgan-stanley', branches: [] },
      { slug: 'icici-bank', branches: [] },
      { slug: 'deloitte', branches: [] },
      { slug: 'pwc', branches: [] },
      { slug: 'fractal-analytics', branches: [] },
      { slug: 'texas-instruments', branches: ['ECE', 'EEE', 'ICE'] },
      { slug: 'honeywell', branches: [] },
      { slug: 'mahindra', branches: ['ME', 'EEE', 'Prod'] },
    ],
  },
  {
    code: 'DTU',
    name: 'Delhi Technological University (DTU)',
    collegeType: 'Public University',
    city: 'New Delhi',
    state: 'Delhi',
    location: 'Bawana Road, New Delhi, Delhi',
    domain: 'dtu.ac.in',
    website: 'https://dtu.ac.in',
    placementPortalUrl: 'https://tnp.dtu.ac.in/',
    officialReportsUrl: 'https://dtu.ac.in',
    verifiedCycleSummary: '2024-2025 T&P batch highlights: 350+ visiting companies, ~1,486 B.Tech offers.',
    isSample: false,
    sourceTitle: 'DTU Training & Placement Cell Official Batch Report (2024-25)',
    sourceUrl: 'https://tnp.dtu.ac.in/',
    academicYear: '2024-2025',
    recruitmentYear: 2025,
    verifiedRecruiters: [
      { slug: 'google', branches: ['COE', 'SE', 'IT', 'MCE', 'ECE'] },
      { slug: 'microsoft', branches: ['COE', 'SE', 'IT', 'MCE', 'ECE'] },
      { slug: 'apple', branches: ['COE', 'ECE'] },
      { slug: 'amazon', branches: ['COE', 'SE', 'IT', 'MCE', 'ECE'] },
      { slug: 'adobe', branches: ['COE', 'SE', 'IT'] },
      { slug: 'salesforce', branches: ['COE', 'SE', 'IT'] },
      { slug: 'atlassian', branches: ['COE', 'SE', 'IT'] },
      { slug: 'cisco', branches: ['COE', 'ECE', 'IT'] },
      { slug: 'oracle', branches: ['COE', 'SE', 'IT', 'ECE'] },
      { slug: 'goldman-sachs', branches: [] },
      { slug: 'jpmorgan-chase', branches: [] },
      { slug: 'barclays', branches: [] },
      { slug: 'mastercard', branches: [] },
      { slug: 'american-express', branches: [] },
      { slug: 'qualcomm', branches: ['ECE', 'EE', 'COE'] },
      { slug: 'marvell-technology', branches: ['ECE', 'EE', 'M.Tech VLSI'] },
      { slug: 'texas-instruments', branches: ['ECE', 'EE'] },
      { slug: 'ge-healthcare', branches: ['COE', 'ECE', 'EE'] },
      { slug: 'schneider-electric', branches: ['EE', 'ME', 'ECE'] },
      { slug: 'john-deere', branches: ['ME', 'AE', 'PE', 'COE'] },
      { slug: 'deloitte', branches: [] },
      { slug: 'pwc', branches: [] },
      { slug: 'ey', branches: [] },
    ],
  },
  {
    code: 'IIITB',
    name: 'IIIT Bangalore',
    collegeType: 'IIIT',
    city: 'Bengaluru',
    state: 'Karnataka',
    location: 'Electronic City, Bengaluru, Karnataka',
    domain: 'iiitb.ac.in',
    website: 'https://www.iiitb.ac.in',
    placementPortalUrl: 'https://www.iiitb.ac.in/placement-statistics',
    officialReportsUrl: 'https://www.iiitb.ac.in/placement-statistics',
    verifiedCycleSummary: '2024-2025 official statistics: 656 total offers (306 full-time + 350 internships).',
    isSample: false,
    sourceTitle: 'IIIT Bangalore Official Placement Statistics Portal (2024-25)',
    sourceUrl: 'https://www.iiitb.ac.in/placement-statistics',
    academicYear: '2024-2025',
    recruitmentYear: 2025,
    verifiedRecruiters: [
      { slug: 'google', branches: ['iMTech CSE', 'M.Tech CSE'] },
      { slug: 'microsoft', branches: ['iMTech CSE', 'M.Tech CSE'] },
      { slug: 'amazon', branches: ['iMTech CSE', 'iMTech ECE', 'M.Tech'] },
      { slug: 'apple', branches: ['iMTech CSE', 'iMTech ECE'] },
      { slug: 'meta', branches: ['iMTech CSE'] },
      { slug: 'adobe', branches: ['iMTech CSE', 'M.Tech CSE'] },
      { slug: 'cisco', branches: ['iMTech CSE', 'iMTech ECE'] },
      { slug: 'texas-instruments', branches: ['iMTech ECE', 'M.Tech ESD'] },
      { slug: 'qualcomm', branches: ['iMTech ECE', 'M.Tech ESD'] },
      { slug: 'intel', branches: ['iMTech ECE', 'M.Tech ESD'] },
      { slug: 'nvidia', branches: ['iMTech CSE', 'iMTech ECE'] },
      { slug: 'uber', branches: ['iMTech CSE'] },
      { slug: 'flipkart', branches: ['iMTech CSE'] },
      { slug: 'intuit', branches: ['iMTech CSE'] },
      { slug: 'goldman-sachs', branches: ['iMTech CSE', 'iMTech ECE'] },
      { slug: 'barclays', branches: ['iMTech CSE', 'M.Tech CSE'] },
      { slug: 'icici-bank', branches: ['iMTech CSE', 'M.Tech'] },
      { slug: 'oracle', branches: ['iMTech CSE', 'M.Tech CSE'] },
      { slug: 'walmart', branches: ['iMTech CSE', 'M.Tech CSE'] },
      { slug: 'ibm', branches: ['iMTech CSE', 'M.Tech CSE'] },
      { slug: 'servicenow', branches: ['iMTech CSE'] },
      { slug: 'zomato', branches: ['iMTech CSE'] },
      { slug: 'paypal', branches: ['iMTech CSE'] },
    ],
  },
];

export async function seedRealWorldIntelligence({ manageConnection = false } = {}) {
  if (manageConnection) {
    await connectDB();
  }

  await Promise.all([
    College.syncIndexes(),
    Company.syncIndexes(),
    SourceDocument.syncIndexes(),
    PlacementRecord.syncIndexes(),
  ]);

  logger.info(`Upserting ${REAL_WORLD_COMPANIES.length} real-world canonical companies...`);
  const companyBySlug = new Map();

  for (const item of REAL_WORLD_COMPANIES) {
    const doc = await Company.findOneAndUpdate(
      { slug: item.slug, isGlobalCatalog: true },
      {
        $set: {
          ...item,
          collegeId: null,
          logoUrl: `/api/companies/logo/${item.slug}`,
          lastUpdated: new Date(),
        },
      },
      { upsert: true, new: true }
    );
    companyBySlug.set(item.slug, doc);
  }

  const now = new Date();
  let collegesUpserted = 0;
  let recordsUpserted = 0;

  for (const colCfg of OFFICIAL_COLLEGES) {
    const college = await College.findOneAndUpdate(
      { code: colCfg.code },
      {
        $set: {
          name: colCfg.name,
          code: colCfg.code,
          collegeType: colCfg.collegeType,
          city: colCfg.city,
          state: colCfg.state,
          location: colCfg.location,
          domain: colCfg.domain,
          website: colCfg.website,
          placementPortalUrl: colCfg.placementPortalUrl,
          officialReportsUrl: colCfg.officialReportsUrl,
          isActive: true,
          isSample: false,
        },
      },
      { upsert: true, new: true }
    );
    collegesUpserted += 1;

    const sourceDoc = await SourceDocument.findOneAndUpdate(
      {
        collegeId: college._id,
        title: colCfg.sourceTitle,
        academicYear: colCfg.academicYear,
      },
      {
        $set: {
          documentType: 'official_placement_portal',
          sourceUrl: colCfg.sourceUrl,
          academicYear: colCfg.academicYear,
          publisher: `${colCfg.name} Placement Cell`,
          verificationStatus: 'VERIFIED',
          lastVerifiedAt: now,
          notes: `${colCfg.verifiedCycleSummary} Per-company counts and unreleased role packages are shown strictly as "Not published by the college." unless documented verbatim.`,
        },
      },
      { upsert: true, new: true }
    );

    for (const rec of colCfg.verifiedRecruiters) {
      const company = companyBySlug.get(rec.slug);
      if (!company) {
        logger.warn({ slug: rec.slug }, 'Missing canonical company for placement record');
        continue;
      }

      const roles = rec.role
        ? [
            {
              title: rec.role,
              category: company.primaryCategory || 'Engineering',
              workMode: 'unspecified',
              locations: [],
              offersForRole: null,
              packageDetails: rec.ctcLpa
                ? {
                    compensationType: 'annual_ctc',
                    currency: 'INR',
                    unitLabel: 'LPA',
                    minCtc: rec.ctcLpa,
                    maxCtc: rec.ctcLpa,
                    fixedPay: null,
                    variablePay: null,
                    monthlySalary: null,
                    notes: 'Published indicative figure in official cycle summary.',
                  }
                : { compensationType: 'unspecified' },
            },
          ]
        : [];

      const packageSummary = rec.ctcLpa
        ? {
            compensationType: 'annual_ctc',
            currency: 'INR',
            unitLabel: 'LPA',
            minCtc: rec.ctcLpa,
            maxCtc: rec.ctcLpa,
            fixedPay: null,
            variablePay: null,
            monthlySalary: null,
            notes: 'Indicative package published in public placement summary.',
          }
        : { compensationType: 'unspecified' };

      await PlacementRecord.findOneAndUpdate(
        {
          collegeId: college._id,
          companyId: company._id,
          recruitmentYear: colCfg.recruitmentYear,
        },
        {
          $set: {
            academicYear: colCfg.academicYear,
            recruiterListed: true,
            campusDriveConfirmed: true,
            eligibleBranches: rec.branches || [],
            studentsEligible: null,
            studentsRegistered: null,
            studentsAppeared: null,
            studentsShortlisted: null,
            studentsSelected: null,
            offersIssued: null,
            eligibility: {
              minCgpa: null,
              maxBacklogs: null,
              backlogPolicy: '',
              graduationYears: [colCfg.recruitmentYear],
              requiredSkills: [],
              otherConditions: '',
            },
            roles,
            packageSummary,
            rounds: [],
            sourceDocumentId: sourceDoc._id,
            sourceName: colCfg.sourceTitle,
            sourceUrl: colCfg.sourceUrl,
            verificationStatus: 'VERIFIED',
            lastVerifiedAt: now,
            verificationNotes:
              'Confirmed in official campus placement report/portal summary. Undisclosed counts/packages remain marked "Not published by the college."',
            isSample: false,
          },
        },
        { upsert: true, new: true }
      );
      recordsUpserted += 1;
    }
  }

  logger.info(
    {
      companiesUpserted: companyBySlug.size,
      collegesUpserted,
      recordsUpserted,
    },
    'Real-world Company Intelligence directory & verified college records seeded'
  );

  if (manageConnection) {
    await disconnectDB();
  }
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isDirectRun) {
  seedRealWorldIntelligence({ manageConnection: true }).catch((err) => {
    logger.error({ err }, 'Real-world intelligence seed failed');
    process.exit(1);
  });
}
