import mongoose from 'mongoose';
import { VERIFICATION_STATUSES } from './SourceDocument.js';

export const packageDetailsSchema = new mongoose.Schema(
  {
    compensationType: {
      type: String,
      enum: ['annual_ctc', 'monthly_salary', 'monthly_stipend', 'mixed', 'unspecified'],
      default: 'unspecified',
    },
    currency: { type: String, trim: true, default: 'INR' },
    unitLabel: { type: String, trim: true, default: 'LPA' },
    minCtc: { type: Number, min: 0, default: null },
    maxCtc: { type: Number, min: 0, default: null },
    fixedPay: { type: Number, min: 0, default: null },
    variablePay: { type: Number, min: 0, default: null },
    monthlySalary: { type: Number, min: 0, default: null },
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

    // Distinct official placement facts — null always renders as "Not published by the college."
    recruiterListed: { type: Boolean, default: false },
    campusDriveConfirmed: { type: Boolean, default: false },
    eligibleBranches: { type: [String], default: [] },
    studentsEligible: { type: Number, min: 0, default: null },
    studentsRegistered: { type: Number, min: 0, default: null },
    studentsAppeared: { type: Number, min: 0, default: null },
    studentsShortlisted: { type: Number, min: 0, default: null },
    studentsSelected: { type: Number, min: 0, default: null },
    offersIssued: { type: Number, min: 0, default: null },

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
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

placementRecordSchema.index({ collegeId: 1, companyId: 1, recruitmentYear: 1 }, { unique: true });
placementRecordSchema.index({ companyId: 1, verificationStatus: 1, recruitmentYear: -1 });
placementRecordSchema.index({ collegeId: 1, verificationStatus: 1, recruitmentYear: -1 });

export const PlacementRecord = mongoose.model('PlacementRecord', placementRecordSchema);
