import mongoose from 'mongoose';

const yearlyStatSchema = new mongoose.Schema(
  {
    year: { type: Number, required: true },
    studentsHired: { type: Number, default: 0, min: 0 },
    roles: { type: [String], default: [] },
    minPackageLpa: { type: Number, default: 0, min: 0 },
    maxPackageLpa: { type: Number, default: 0, min: 0 },
    branchBreakdown: [
      {
        branch: { type: String, trim: true },
        hires: { type: Number, default: 0, min: 0 },
        _id: false,
      },
    ],
  },
  { _id: false }
);

const companySchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: false,
      default: null,
      index: true,
    },
    isGlobalCatalog: { type: Boolean, default: false, index: true },
    slug: { type: String, trim: true, lowercase: true, default: '' },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    aliases: { type: [String], default: [] },
    primaryCategory: { type: String, trim: true, default: '', index: true },
    categories: { type: [String], default: [], index: true },
    industry: { type: String, trim: true, default: 'Technology' },
    domain: { type: String, trim: true, lowercase: true, default: '' },
    website: { type: String, trim: true, default: '' },
    careersUrl: { type: String, trim: true, default: '' },
    logoUrl: { type: String, trim: true, default: '' },
    logoProvider: { type: String, trim: true, default: 'gstatic-favicon-v2' },
    headquarters: { type: String, trim: true, default: '' },
    tier: {
      type: String,
      enum: ['dream', 'super_dream', 'core', 'startup'],
      default: 'core',
      index: true,
    },
    visitingStatus: {
      type: String,
      enum: ['active', 'upcoming', 'past'],
      default: 'active',
      index: true,
    },
    averagePackageLpa: { type: Number, min: 0, default: 0 },
    packageRange: {
      minLpa: { type: Number, min: 0, default: 0 },
      maxLpa: { type: Number, min: 0, default: 0 },
    },
    rolesOffered: { type: [String], default: [], index: true },
    requiredSkills: { type: [String], default: [] },
    visitedYears: { type: [Number], default: [], index: true },
    eligibilitySummary: {
      minCgpa: { type: Number, min: 0, max: 10, default: 6.5 },
      allowedBranches: { type: [String], default: [] },
      maxBacklogs: { type: Number, min: 0, default: 0 },
    },
    hiringRoundsTemplate: [
      {
        order: { type: Number, required: true },
        name: { type: String, required: true, trim: true },
        type: { type: String, trim: true, default: 'technical' },
        durationMinutes: { type: Number, default: 60 },
        summary: { type: String, trim: true, default: '' },
        _id: false,
      },
    ],
    yearlyStats: { type: [yearlyStatSchema], default: [] },
    mostHiredRoles: [
      {
        role: { type: String, trim: true },
        count: { type: Number, default: 0 },
        _id: false,
      },
    ],
    faqs: [
      {
        question: { type: String, trim: true },
        answer: { type: String, trim: true },
        _id: false,
      },
    ],
    description: { type: String, trim: true, maxlength: 1200, default: '' },
    source: { type: String, trim: true, default: 'Campus Placement Cell' },
    lastUpdated: { type: Date, default: Date.now },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

companySchema.index({ collegeId: 1, name: 1 }, { unique: true });
companySchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { isGlobalCatalog: true, slug: { $gt: '' } } }
);
companySchema.index({ collegeId: 1, averagePackageLpa: -1 });
companySchema.index({ isGlobalCatalog: 1, name: 1 });
companySchema.index({ categories: 1, name: 1 });

export const Company = mongoose.model('Company', companySchema);
