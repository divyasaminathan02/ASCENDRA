import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  College,
  CollegeAssessment,
  Department,
  Post,
  User,
} from '../models/index.js';
import { logger } from '../utils/logger.js';

const COLLEGE_ENRICHMENTS = {
  IITB: {
    establishedYear: 1958,
    accreditation: 'Institute of National Importance',
    description:
      'Indian Institute of Technology Bombay is a premier public technical and research university located in Powai, Mumbai, renowned for computer science, engineering, and interdisciplinary placement outcomes.',
    degreesOffered: ['B.Tech', 'Dual Degree (B.Tech + M.Tech)', 'M.Tech', 'M.Sc', 'PhD'],
    admissionInfo: {
      overview: 'Admissions to B.Tech programmes through JEE Advanced; M.Tech via GATE.',
      entranceExams: ['JEE Advanced', 'GATE', 'JAM'],
      cutoffSummary: 'Top ranks in JEE Advanced across CSE, EE, Mechanical, and Aerospace.',
      eligibilityNotes: 'As per JoSAA & institute academic senate eligibility norms.',
    },
    departments: [
      { name: 'Computer Science & Engineering', code: 'CSE', degree: 'B.Tech', seats: 171 },
      { name: 'Electrical Engineering', code: 'EE', degree: 'B.Tech', seats: 162 },
      { name: 'Mechanical Engineering', code: 'ME', degree: 'B.Tech', seats: 170 },
    ],
    placementStatsByYear: [
      {
        academicYear: '2024-2025',
        year: 2025,
        studentsPlaced: 1422,
        totalOffers: 1650,
        averagePackageLpa: 23.5,
        medianPackageLpa: 19.6,
        highestPackageLpa: null,
        participatingCompanies: 417,
        sourceUrl: 'https://campus.placements.iitb.ac.in/',
      },
    ],
  },
  IITM: {
    establishedYear: 1959,
    accreditation: 'Institute of National Importance • NIRF #1 Engineering',
    description:
      'IIT Madras is a leading public engineering research institution situated along the Adyar forest sanctuary in Chennai, home to thriving deep-tech incubators and strong campus placements.',
    degreesOffered: ['B.Tech', 'Dual Degree', 'M.Tech', 'BS Data Science', 'PhD'],
    admissionInfo: {
      overview: 'B.Tech admissions through JEE Advanced; postgraduate programmes via GATE.',
      entranceExams: ['JEE Advanced', 'GATE', 'IITM BS Qualifier'],
      cutoffSummary: 'JoSAA counseling ranks across B.Tech and Dual Degree branches.',
      eligibilityNotes: 'Standard JoSAA 75% Class XII / top-20 percentile norms.',
    },
    departments: [
      { name: 'Computer Science & Engineering', code: 'CSE', degree: 'B.Tech', seats: 110 },
      { name: 'Electrical Engineering', code: 'EE', degree: 'B.Tech', seats: 150 },
      { name: 'Data Science & AI', code: 'DSAI', degree: 'B.Tech', seats: 50 },
    ],
    placementStatsByYear: [
      {
        academicYear: '2024-2025',
        year: 2025,
        studentsPlaced: null,
        totalOffers: null,
        averagePackageLpa: 22.0,
        medianPackageLpa: 18.8,
        highestPackageLpa: null,
        participatingCompanies: null,
        sourceUrl: 'https://placement.iitm.ac.in',
      },
    ],
  },
  IIITH: {
    establishedYear: 1998,
    accreditation: 'NAAC A++ • Research University',
    description:
      'International Institute of Information Technology Hyderabad specializes in computer science, AI research, electronics, and strong software engineering campus placements.',
    degreesOffered: ['B.Tech', 'Dual Degree (B.Tech + MS)', 'M.Tech', 'MS by Research'],
    admissionInfo: {
      overview: 'Admissions via JEE Main, UGEE, and Spec routes.',
      entranceExams: ['JEE Main', 'UGEE', 'PGEE'],
      cutoffSummary: 'Highly selective CS and ECE cutoffs.',
      eligibilityNotes: 'Refer to official IIIT-H UG admissions portal.',
    },
    departments: [
      { name: 'Computer Science & Engineering', code: 'CSE', degree: 'B.Tech', seats: 105 },
      { name: 'Electronics & Communication Engineering', code: 'ECE', degree: 'B.Tech', seats: 65 },
    ],
  },
  NITT: {
    establishedYear: 1964,
    accreditation: 'Institute of National Importance',
    description:
      'National Institute of Technology Tiruchirappalli is one of India’s premier NITs with deep industry connections across software, analytics, and core manufacturing.',
    degreesOffered: ['B.Tech', 'B.Arch', 'M.Tech', 'MCA'],
    admissionInfo: {
      overview: 'B.Tech admissions via JEE Main & JoSAA / CSAB.',
      entranceExams: ['JEE Main', 'GATE', 'NIMCET'],
      cutoffSummary: 'Home State & Other State JoSAA rank cutoffs.',
      eligibilityNotes: 'Standard JoSAA & NIT council norms.',
    },
    departments: [
      { name: 'Computer Science & Engineering', code: 'CSE', degree: 'B.Tech', seats: 115 },
      { name: 'Electronics & Communication Engineering', code: 'ECE', degree: 'B.Tech', seats: 115 },
    ],
  },
  DTU: {
    establishedYear: 1941,
    accreditation: 'State Technological University • Delhi',
    description:
      'Delhi Technological University in Rohini, New Delhi combines nearly eight decades of engineering heritage with vibrant software, product, and consulting placements.',
    degreesOffered: ['B.Tech', 'M.Tech', 'MBA', 'B.Des'],
    admissionInfo: {
      overview: 'B.Tech admissions conducted via JAC Delhi using JEE Main ranks.',
      entranceExams: ['JEE Main', 'GATE'],
      cutoffSummary: 'JAC Delhi category & region cutoffs.',
      eligibilityNotes: 'Minimum 60% in PCM for JAC Delhi eligibility.',
    },
    departments: [
      { name: 'Computer Science & Engineering', code: 'COE', degree: 'B.Tech', seats: 480 },
      { name: 'Software Engineering', code: 'SE', degree: 'B.Tech', seats: 180 },
      { name: 'Information Technology', code: 'IT', degree: 'B.Tech', seats: 180 },
    ],
  },
  IIITB: {
    establishedYear: 1999,
    accreditation: 'Deemed University • Bengaluru',
    description:
      'IIIT Bangalore sits in Electronic City, Bengaluru, offering Integrated M.Tech and postgraduate technology degrees tightly connected to Bengaluru’s engineering ecosystem.',
    degreesOffered: ['B.Tech', 'Integrated M.Tech', 'M.Tech', 'M.Sc Digital Society'],
    admissionInfo: {
      overview: 'Admissions based on JEE Main percentile & GATE scores.',
      entranceExams: ['JEE Main', 'GATE'],
      cutoffSummary: 'Competitive JEE Main percentile threshold.',
      eligibilityNotes: 'Official IIITB admissions guidelines apply.',
    },
    departments: [
      { name: 'Computer Science & Engineering', code: 'CSE', degree: 'B.Tech', seats: 120 },
      { name: 'Electronics & Communication', code: 'ECE', degree: 'B.Tech', seats: 60 },
    ],
  },
  'SAMPLE-HIT': {
    establishedYear: 2010,
    accreditation: 'SAMPLE Demo University',
    description:
      'SAMPLE — Horizon Institute of Technology is a demonstration campus workspace configured to showcase ASCENDRA AI interviews, college assessments, and placement workflows.',
    degreesOffered: ['B.Tech', 'M.Tech', 'MCA'],
    admissionInfo: {
      overview: 'SAMPLE admissions overview for demo exploration.',
      entranceExams: ['SAMPLE CET', 'JEE Main'],
      cutoffSummary: 'SAMPLE cutoff guidance.',
      eligibilityNotes: 'Demo workspace data clearly labelled SAMPLE.',
    },
    departments: [
      { name: 'Computer Science', code: 'CSE', degree: 'B.Tech', seats: 180 },
      { name: 'Information Science', code: 'ISE', degree: 'B.Tech', seats: 120 },
      { name: 'Electronics & Communication', code: 'ECE', degree: 'B.Tech', seats: 120 },
    ],
    placementStatsByYear: [
      {
        academicYear: '2025-2026',
        year: 2026,
        studentsPlaced: 312,
        totalOffers: 348,
        averagePackageLpa: 11.4,
        medianPackageLpa: 9.8,
        highestPackageLpa: 28.0,
        participatingCompanies: 44,
        sourceUrl: '',
      },
    ],
  },
};

export async function enrichEcosystem({ disconnect = true } = {}) {
  await connectDB();

  const colleges = await College.find({ isActive: true });
  for (const col of colleges) {
    col.dataOrigin = col.isSample ? 'demo_data' : col.dataOrigin || 'officially_verified';
    col.country = col.country || 'India';
    if (!col.sourceName) {
      col.sourceName = col.isSample ? 'ASCENDRA Demo Seed' : 'Official College Placement Portal';
    }
    const enrich = COLLEGE_ENRICHMENTS[col.code];
    if (!enrich) {
      await col.save();
      continue;
    }
    col.establishedYear = col.establishedYear || enrich.establishedYear;
    col.accreditation = col.accreditation || enrich.accreditation;
    col.description = col.description || enrich.description;
    if (!col.degreesOffered?.length) col.degreesOffered = enrich.degreesOffered;
    if (!col.departments?.length) col.departments = enrich.departments;
    if (!col.admissionInfo?.overview) col.admissionInfo = enrich.admissionInfo;
    if (!col.placementStatsByYear?.length && enrich.placementStatsByYear) {
      col.placementStatsByYear = enrich.placementStatsByYear;
    }
    await col.save();

    for (const d of enrich.departments || []) {
      await Department.updateOne(
        { collegeId: col._id, name: d.name, degree: d.degree },
        {
          $setOnInsert: {
            collegeId: col._id,
            name: d.name,
            code: d.code,
            degree: d.degree,
            seats: d.seats,
            isActive: true,
          },
        },
        { upsert: true }
      );
    }
  }

  // Enrich alumni demo accounts with employment & mentorship fields
  await User.updateOne(
    { email: 'alumni@horizon.sample.edu' },
    {
      $set: {
        currentCompany: 'Razorpay',
        currentJobRole: 'Software Development Engineer II',
        isOpenToMentor: true,
        mentorshipTopics: ['Backend Systems', 'DSA Interviews', 'Resume Reviews'],
        headline: 'SDE II at Razorpay • SAMPLE Horizon Alumni Mentor',
        degree: 'B.Tech',
        userCategory: 'alumni',
      },
    }
  );
  await User.updateOne(
    { email: 'ananya.alumni@horizon.sample.edu' },
    {
      $set: {
        currentCompany: 'Microsoft',
        currentJobRole: 'Applied Data Scientist',
        isOpenToMentor: true,
        mentorshipTopics: ['ML Interviews', 'SQL & Analytics'],
        headline: 'Data Scientist at Microsoft • SAMPLE Horizon Alumni',
        degree: 'B.Tech',
        userCategory: 'alumni',
      },
    }
  );

  // Add incoming student demo user if absent
  const iitb = await College.findOne({ code: 'IITB' }).select('_id');
  const iitm = await College.findOne({ code: 'IITM' }).select('_id');
  const incomingExists = await User.findOne({ email: 'incoming@ascendra.sample.edu' });
  if (!incomingExists) {
    const passwordHash = await bcrypt.hash('AscendraDemo2026!', 12);
    await User.create({
      collegeId: null,
      name: 'SAMPLE Diya Nair (Incoming)',
      email: 'incoming@ascendra.sample.edu',
      passwordHash,
      role: 'incoming_student',
      userCategory: 'incoming_student',
      interestedCollegeIds: [iitb?._id, iitm?._id].filter(Boolean),
      interestedDegree: 'B.Tech',
      interestedDepartment: 'Computer Science',
      expectedAdmissionYear: 2027,
      location: 'Kochi, Kerala',
      headline: 'Aspiring CSE Student exploring IITs & NITs • SAMPLE',
      bio: 'Comparing campus placement records and connecting with alumni before counseling.',
      isEmailVerified: true,
      isSample: true,
    });
  }

  // Seed Community Posts if empty
  const postsCount = await Post.countDocuments();
  const alumniUser = await User.findOne({ email: 'alumni@horizon.sample.edu' });
  const studentUser = await User.findOne({ email: 'aarav@horizon.sample.edu' });
  const sampleCol = await College.findOne({ code: 'SAMPLE-HIT' });
  const officerUser = await User.findOne({ email: 'officer@horizon.sample.edu' });

  if (postsCount === 0 && alumniUser && studentUser) {
    await Post.insertMany([
      {
        authorId: alumniUser._id,
        collegeId: sampleCol?._id || null,
        postType: 'mentorship_offer',
        title: 'SAMPLE — Office hours for upcoming SDE Backend rounds',
        content:
          'Happy to review resumes and walk juniors through REST API design, indexing trade-offs, and behavioral STAR stories before placement season starts.',
        companyName: 'Razorpay',
        tags: ['Mentorship', 'Backend', 'DSA'],
        visibility: 'public',
        isSample: true,
      },
      {
        authorId: studentUser._id,
        collegeId: sampleCol?._id || null,
        postType: 'update',
        title: 'SAMPLE — Completed 4-week Dynamic Programming & SQL sprint',
        content:
          'Sharing my structured revision checklist for trees, DP state transitions, and relational query optimization ahead of campus drives.',
        tags: ['DSA', 'DBMS', 'Prep'],
        visibility: 'public',
        isSample: true,
      },
    ]);
  }

  // Seed College & Global Practice Assessments if empty
  const assessCount = await CollegeAssessment.countDocuments();
  if (assessCount === 0 && officerUser && sampleCol) {
    await CollegeAssessment.insertMany([
      {
        collegeId: sampleCol._id,
        createdBy: officerUser._id,
        title: 'SAMPLE — CSE Core Placement Readiness Diagnostic',
        description:
          'College-assigned assessment covering Data Structures, DBMS indexing, and OS concurrency for upcoming product drives.',
        category: 'technical',
        scope: 'college',
        allowedDepartments: [],
        allowedGraduationYears: [],
        durationMinutes: 25,
        isPublished: true,
        isSample: true,
        questions: [
          {
            prompt: 'Which data structure gives O(1) average lookup and supports LRU cache eviction with O(1) updates when paired with a doubly linked list?',
            type: 'mcq',
            options: ['Hash Map', 'Binary Search Tree', 'Min Heap', 'Adjacency List'],
            correctAnswer: 'Hash Map',
            topic: 'DSA',
            difficulty: 'easy',
            marks: 10,
            explanation: 'A Hash Map maps keys directly to doubly linked list nodes for O(1) lookup and O(1) reordering.',
          },
          {
            prompt: 'Which normal form eliminates transitive dependency of non-key attributes on a candidate key?',
            type: 'mcq',
            options: ['1NF', '2NF', '3NF', 'UNF'],
            correctAnswer: '3NF',
            topic: 'DBMS',
            difficulty: 'medium',
            marks: 10,
            explanation: 'Third Normal Form (3NF) removes transitive dependencies on candidate keys.',
          },
          {
            prompt: 'What is the worst-case time complexity of Binary Search on a sorted array of size n?',
            type: 'mcq',
            options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
            correctAnswer: 'O(log n)',
            topic: 'Algorithms',
            difficulty: 'easy',
            marks: 10,
            explanation: 'Each comparison halves the search space, yielding O(log n).',
          },
        ],
      },
      {
        collegeId: null,
        createdBy: officerUser._id,
        title: 'SAMPLE — Global Quantitative & Logical Aptitude Warmup',
        description:
          'Platform-wide practice test for quantitative speed, probability, and logical deduction.',
        category: 'aptitude',
        scope: 'global',
        durationMinutes: 20,
        isPublished: true,
        isSample: true,
        questions: [
          {
            prompt: 'A train 150m long passes a pole in 15 seconds. What is its speed in km/hr?',
            type: 'mcq',
            options: ['36 km/hr', '40 km/hr', '45 km/hr', '54 km/hr'],
            correctAnswer: '36 km/hr',
            topic: 'Speed & Distance',
            difficulty: 'easy',
            marks: 10,
            explanation: '150 / 15 = 10 m/s; 10 * 18 / 5 = 36 km/hr.',
          },
          {
            prompt: 'Two fair dice are thrown simultaneously. What is the probability of getting a sum equal to 7?',
            type: 'mcq',
            options: ['1/6', '1/12', '5/36', '1/9'],
            correctAnswer: '1/6',
            topic: 'Probability',
            difficulty: 'medium',
            marks: 10,
            explanation: '6 favorable pairs out of 36 outcomes = 6/36 = 1/6.',
          },
        ],
      },
    ]);
  }

  logger.info('ASCENDRA ecosystem enrichment complete.');
  if (disconnect) {
    await disconnectDB();
  }
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('seedEcosystemEnrichment.js')) {
  enrichEcosystem({ disconnect: true }).catch((err) => {
    logger.error({ err }, 'Ecosystem enrichment failed');
    process.exit(1);
  });
}
