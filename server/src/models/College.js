import mongoose from 'mongoose';

export const COLLEGE_DATA_ORIGINS = [
  'officially_verified',
  'source_imported',
  'community_contributed',
  'demo_data',
];

export function normalizeCollegeName(name = '') {
  return String(name || '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/\bindian institute of technology\b/g, 'iit')
    .replace(/\bnational institute of technology\b/g, 'nit')
    .replace(/\binternational institute of information technology\b/g, 'iiit')
    .replace(/\bindian institute of information technology\b/g, 'iiit')
    .replace(/\bindian institute of science\b/g, 'iisc')
    .replace(/\bdelhi technological university\b/g, 'dtu')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|of|for|and|in|at)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const departmentSummarySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, trim: true, uppercase: true, maxlength: 20, default: '' },
    degree: { type: String, trim: true, maxlength: 60, default: 'B.Tech' },
    seats: { type: Number, min: 0, default: null },
  },
  { _id: false }
);

const programmeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    degree: { type: String, trim: true, maxlength: 60, default: '' },
    department: { type: String, trim: true, maxlength: 100, default: '' },
    durationYears: { type: Number, min: 1, max: 6, default: 4 },
    intake: { type: Number, min: 0, default: null },
  },
  { _id: false }
);

const departmentPlacementStatSchema = new mongoose.Schema(
  {
    department: { type: String, required: true, trim: true, maxlength: 120 },
    degree: { type: String, trim: true, maxlength: 60, default: '' },
    eligibleStudents: { type: Number, min: 0, default: null },
    studentsPlaced: { type: Number, min: 0, default: null },
    totalOffers: { type: Number, min: 0, default: null },
    placementPercentage: { type: Number, min: 0, max: 100, default: null },
    highestPackageLpa: { type: Number, min: 0, default: null },
    averagePackageLpa: { type: Number, min: 0, default: null },
    medianPackageLpa: { type: Number, min: 0, default: null },
    recruitingCompaniesCount: { type: Number, min: 0, default: null },
    sourceUrl: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const yearlyPlacementStatSchema = new mongoose.Schema(
  {
    academicYear: { type: String, required: true, trim: true, maxlength: 24 },
    year: { type: Number, required: true, min: 2000, max: 2035 },
    eligibleStudents: { type: Number, min: 0, default: null },
    studentsPlaced: { type: Number, min: 0, default: null },
    totalOffers: { type: Number, min: 0, default: null },
    placementPercentage: { type: Number, min: 0, max: 100, default: null },
    highestPackageLpa: { type: Number, min: 0, default: null },
    averagePackageLpa: { type: Number, min: 0, default: null },
    medianPackageLpa: { type: Number, min: 0, default: null },
    participatingCompanies: { type: Number, min: 0, default: null },
    sourceName: { type: String, trim: true, default: '' },
    sourceUrl: { type: String, trim: true, default: '' },
    verificationStatus: {
      type: String,
      enum: ['VERIFIED', 'PENDING', 'UNAVAILABLE', 'OUTDATED', 'REJECTED'],
      default: 'VERIFIED',
    },
    departmentStats: { type: [departmentPlacementStatSchema], default: [] },
  },
  { _id: false }
);

const collegeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 220 },
    normalizedName: { type: String, trim: true, lowercase: true, index: true },
    aliases: { type: [String], default: [] },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 32 },
    collegeType: {
      type: String,
      enum: [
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
      ],
      default: 'Engineering College',
    },
    universityAffiliation: { type: String, trim: true, maxlength: 200, default: '' },
    domain: { type: String, trim: true, lowercase: true, default: '' },
    city: { type: String, trim: true, default: '' },
    district: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, default: 'India' },
    location: { type: String, trim: true, default: '' },
    website: { type: String, trim: true, default: '' },
    placementPortalUrl: { type: String, trim: true, default: '' },
    officialReportsUrl: { type: String, trim: true, default: '' },
    logoUrl: { type: String, trim: true, default: '' },
    coverImageUrl: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, maxlength: 1500, default: '' },
    establishedYear: { type: Number, min: 1800, max: 2035, default: null },
    accreditation: { type: String, trim: true, maxlength: 120, default: '' },
    degreesOffered: { type: [String], default: [] },
    departments: { type: [departmentSummarySchema], default: [] },
    programmes: { type: [programmeSchema], default: [] },
    admissionInfo: {
      overview: { type: String, trim: true, maxlength: 1000, default: '' },
      entranceExams: { type: [String], default: [] },
      cutoffSummary: { type: String, trim: true, maxlength: 400, default: '' },
      applicationUrl: { type: String, trim: true, default: '' },
      eligibilityNotes: { type: String, trim: true, maxlength: 600, default: '' },
    },
    placementStatsByYear: { type: [yearlyPlacementStatSchema], default: [] },
    sourceName: { type: String, trim: true, default: '' },
    sourceRecordId: { type: String, trim: true, index: true, sparse: true },
    rorId: { type: String, trim: true, index: true, sparse: true },
    sourceUrl: { type: String, trim: true, default: '' },
    lastSyncedAt: { type: Date, default: null },
    dataOrigin: {
      type: String,
      enum: COLLEGE_DATA_ORIGINS,
      default: 'officially_verified',
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ['VERIFIED', 'PENDING', 'UNVERIFIED'],
      default: 'VERIFIED',
      index: true,
    },
    isActive: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false, index: true },
    settings: {
      placementCycle: { type: String, default: '2026-2027' },
      allowAlumniPosts: { type: Boolean, default: true },
      requireOfficerApproval: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

collegeSchema.pre('save', function syncNormalizedName(next) {
  if (this.name) {
    this.normalizedName = normalizeCollegeName(this.name);
  }
  next();
});

collegeSchema.index({ name: 'text', city: 'text', state: 'text', aliases: 'text', code: 1 });
collegeSchema.index({ sourceName: 1, sourceRecordId: 1 }, { sparse: true });

export const College = mongoose.model('College', collegeSchema);
