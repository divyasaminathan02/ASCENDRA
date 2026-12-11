import mongoose from 'mongoose';

const roundSummarySchema = new mongoose.Schema(
  {
    roundName: { type: String, required: true, trim: true },
    roundType: { type: String, trim: true, default: 'technical' },
    notes: { type: String, trim: true },
    questions: { type: [String], default: [] },
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, trim: true, default: 'student' },
    text: { type: String, required: true, trim: true, maxlength: 800 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const reportSchema = new mongoose.Schema(
  {
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, trim: true, maxlength: 400 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const interviewExperienceSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    authorCollegeName: { type: String, trim: true, maxlength: 160, default: '' },
    graduationYear: { type: Number, min: 1990, max: 2040 },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    companyName: { type: String, required: true, trim: true, maxlength: 140 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    year: { type: Number, min: 2018, max: 2035, default: 2026, index: true },
    interviewYear: { type: Number, min: 2015, max: 2035 },
    outcome: {
      type: String,
      enum: ['selected', 'rejected', 'waitlisted', 'ongoing'],
      default: 'selected',
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    roundsSummary: { type: [roundSummarySchema], default: [] },
    questionsAsked: { type: [String], default: [] },
    technicalQuestions: { type: [String], default: [] },
    codingProblems: { type: [String], default: [] },
    aptitudeQuestions: { type: [String], default: [] },
    hrQuestions: { type: [String], default: [] },
    topicsCovered: { type: [String], default: [] },
    tips: { type: String, trim: true, maxlength: 2500 },
    supportingDocumentUrl: { type: String, trim: true, maxlength: 400, default: '' },
    supportingDocumentName: { type: String, trim: true, maxlength: 200, default: '' },
    isAnonymous: { type: Boolean, default: false },
    isVerifiedPost: { type: Boolean, default: false, index: true },
    contributionType: {
      type: String,
      enum: ['community', 'verified_alumni', 'official'],
      default: 'community',
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'correction_requested'],
      default: 'pending',
      index: true,
    },
    moderationNote: { type: String, trim: true, maxlength: 500, default: '' },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewHistory: [
      {
        action: { type: String, trim: true, required: true },
        moderatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        moderatorRole: { type: String, trim: true, default: '' },
        reason: { type: String, trim: true, maxlength: 500, default: '' },
        reviewedAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    upvotes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    bookmarks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: { type: [commentSchema], default: [] },
    reports: { type: [reportSchema], default: [] },
    source: { type: String, trim: true, default: 'Student Submission' },
    lastUpdated: { type: Date, default: Date.now },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

interviewExperienceSchema.index({ collegeId: 1, verificationStatus: 1, createdAt: -1 });
interviewExperienceSchema.index({ collegeId: 1, companyName: 1, role: 1, year: -1 });
interviewExperienceSchema.index({ verificationStatus: 1, topicsCovered: 1, companyName: 1 });

export const InterviewExperience = mongoose.model(
  'InterviewExperience',
  interviewExperienceSchema
);
