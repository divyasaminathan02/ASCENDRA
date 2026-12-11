import mongoose from 'mongoose';
import { VERIFICATION_STATUSES } from './SourceDocument.js';

export const PLACEMENT_DATA_CLASSIFICATIONS = [
  'officially_verified',
  'community_contributed',
  'source_imported',
  'demo_data',
  'rejected',
];

export const RECRUITMENT_TYPES = ['on_campus', 'off_campus', 'internship', 'pool_campus'];

export const packageDetailsSchema = new mongoose.Schema(
  {
    compensationType: {
      type: String,
      enum: ['annual_ctc', 'monthly_salary', 'monthly_stipend', 'mixed', 'unspecified'],
      default: 'unspecified',
    },
    packagePeriod: {
      type: String,
      enum: ['annual', 'monthly', 'total_internship', 'unspecified'],
      default: 'unspecified',
    },
    currency: { type: String, trim: true, default: 'INR' },
    unitLabel: { type: String, trim: true, default: 'LPA' },
    minCtc: { type: Number, min: 0, default: null },
    maxCtc: { type: Number, min: 0, default: null },
    fixedPay: { type: Number, min: 0, default: null },
    variablePay: { type: Number, min: 0, default: null },
    monthlySalary: { type: Number, min: 0, default: null },
    internshipStipend: { type: Number, min: 0, default: null },
    notes: { type: String, trim: true, maxlength: 400, default: '' },
  },
  { _id: false }
);

export const jobRoleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, trim: true, default: 'Engineering' },
    workMode: {
      type: String,
      enum: ['onsite', 'hybrid', 'remote', 'unspecified'],
      default: 'unspecified',
    },
    locations: { type: [String], default: [] },
    offersForRole: { type: Number, min: 0, default: null },
    packageDetails: { type: packageDetailsSchema, default: () => ({}) },
  },
  { _id: true }
);

export const recruitmentRoundSchema = new mongoose.Schema(
  {
    order: { type: Number, required: true, min: 1 },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    roundType: {
      type: String,
      enum: [
        'online_assessment',
        'coding_assessment',
        'aptitude',
        'group_discussion',
        'technical_interview',
        'managerial_interview',
        'hr_interview',
        'case_study',
        'other',
      ],
      default: 'other',
    },
    durationMinutes: { type: Number, min: 1, default: null },
    mode: {
      type: String,
      enum: ['online', 'offline', 'hybrid', 'unspecified'],
      default: 'unspecified',
    },
    description: { type: String, trim: true, maxlength: 600, default: '' },
    eliminationRound: { type: Boolean, default: null },
  },
  { _id: true }
);

const placementRecordSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
      index: true,
    },
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    recruitmentYear: { type: Number, required: true, min: 2000, max: 2035, index: true },
    academicYear: { type: String, required: true, trim: true, maxlength: 20 },
    recruitmentType: {
      type: String,
      enum: RECRUITMENT_TYPES,
      default: 'on_campus',
      index: true,
    },
    employmentType: { type: String, trim: true, maxlength: 80, default: 'Full Time' },
    jobDescription: { type: String, trim: true, maxlength: 3000, default: '' },
    jobLocations: { type: [String], default: [] },
    department: { type: String, trim: true, maxlength: 140, default: '' },
    eligibleDegrees: { type: [String], default: [] },
    eligibleDepartments: { type: [String], default: [] },

    // Distinct official placement facts — null always renders as "Not Available" / "Not published"
    recruiterListed: { type: Boolean, default: false },
    campusDriveConfirmed: { type: Boolean, default: false },
    eligibleBranches: { type: [String], default: [] },
    studentsEligible: { type: Number, min: 0, default: null },
    studentsRegistered: { type: Number, min: 0, default: null },
    studentsAppeared: { type: Number, min: 0, default: null },
    studentsShortlisted: { type: Number, min: 0, default: null },
    studentsSelected: { type: Number, min: 0, default: null },
    offersIssued: { type: Number, min: 0, default: null },
    studentsPlaced: { type: Number, min: 0, default: null },
    selectionProcessSummary: { type: String, trim: true, maxlength: 1200, default: '' },

    eligibility: {
      minCgpa: { type: Number, min: 0, max: 10, default: null },
      maxBacklogs: { type: Number, min: 0, default: null },
      backlogPolicy: { type: String, trim: true, maxlength: 240, default: '' },
      graduationYears: { type: [Number], default: [] },
      requiredSkills: { type: [String], default: [] },
      otherConditions: { type: String, trim: true, maxlength: 600, default: '' },
    },

    roles: { type: [jobRoleSchema], default: [] },
    packageSummary: { type: packageDetailsSchema, default: () => ({}) },
    rounds: { type: [recruitmentRoundSchema], default: [] },

    // Source traceability & verification status
    sourceDocumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SourceDocument',
      default: null,
    },
    sourceName: { type: String, trim: true, maxlength: 240, default: '' },
    sourceUrl: { type: String, trim: true, maxlength: 600, default: '' },
    sourcePublicationDate: { type: Date, default: null },
    dataClassification: {
      type: String,
      enum: PLACEMENT_DATA_CLASSIFICATIONS,
      default: 'officially_verified',
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    lastVerifiedAt: { type: Date, default: null },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verificationNotes: { type: String, trim: true, maxlength: 1000, default: '' },
    revisionHistory: [
      {
        updatedAt: { type: Date, default: Date.now },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        actorRole: { type: String, trim: true, default: '' },
        summary: { type: String, trim: true, maxlength: 400, default: '' },
        previousSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
        _id: false,
      },
    ],
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

placementRecordSchema.pre('save', function syncPlacementDerivedFields(next) {
  if ((!this.eligibleDepartments || this.eligibleDepartments.length === 0) && this.eligibleBranches?.length) {
    this.eligibleDepartments = [...this.eligibleBranches];
  } else if (
    (!this.eligibleBranches || this.eligibleBranches.length === 0) &&
    this.eligibleDepartments?.length
  ) {
    this.eligibleBranches = [...this.eligibleDepartments];
  }
  if (this.isSample) {
    this.dataClassification = 'demo_data';
  } else if (this.verificationStatus === 'REJECTED') {
    this.dataClassification = 'rejected';
  }
  next();
});

placementRecordSchema.index({ collegeId: 1, companyId: 1, recruitmentYear: 1 }, { unique: true });
placementRecordSchema.index({ companyId: 1, verificationStatus: 1, recruitmentYear: -1 });
placementRecordSchema.index({ collegeId: 1, verificationStatus: 1, recruitmentYear: -1 });
placementRecordSchema.index({ collegeId: 1, dataClassification: 1, recruitmentYear: -1 });

export const PlacementRecord = mongoose.model('PlacementRecord', placementRecordSchema);
