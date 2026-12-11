import mongoose from 'mongoose';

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

const yearlyPlacementStatSchema = new mongoose.Schema(
  {
    academicYear: { type: String, required: true, trim: true, maxlength: 24 },
    year: { type: Number, required: true, min: 2000, max: 2035 },
    studentsPlaced: { type: Number, min: 0, default: null },
    totalOffers: { type: Number, min: 0, default: null },
    highestPackageLpa: { type: Number, min: 0, default: null },
    averagePackageLpa: { type: Number, min: 0, default: null },
    medianPackageLpa: { type: Number, min: 0, default: null },
    participatingCompanies: { type: Number, min: 0, default: null },
    sourceUrl: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const collegeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 24 },
    collegeType: {
      type: String,
      enum: ['IIT', 'NIT', 'IIIT', 'Public University', 'Private University', 'Engineering College', 'Demo'],
      default: 'Engineering College',
    },
    domain: { type: String, trim: true, lowercase: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    location: { type: String, trim: true },
    website: { type: String, trim: true },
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

collegeSchema.index({ name: 'text', city: 'text', state: 'text', code: 1 });

export const College = mongoose.model('College', collegeSchema);
