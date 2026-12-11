import mongoose from 'mongoose';

export const COMPANY_DATA_CLASSIFICATIONS = [
  'source_imported',
  'officially_verified',
  'admin_added',
  'demo_data',
];

export const COMPANY_VERIFICATION_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED', 'UNVERIFIED'];

export function normalizeCompanyName(name = '') {
  return String(name || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(
      /\b(inc|incorporated|ltd|limited|pvt|private|corp|corporation|llc|llp|plc|gmbh|sa|ag|co|technologies|technology|solutions|services|systems|India)\b/gi,
      ' '
    )
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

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
    normalizedName: { type: String, trim: true, lowercase: true, default: '', index: true },
    aliases: { type: [String], default: [] },
    primaryCategory: { type: String, trim: true, default: '', index: true },
    categories: { type: [String], default: [], index: true },
    industry: { type: String, trim: true, default: 'Technology' },
    companyType: { type: String, trim: true, maxlength: 80, default: '' },
    domain: { type: String, trim: true, lowercase: true, default: '' },
    website: { type: String, trim: true, default: '' },
    careersUrl: { type: String, trim: true, default: '' },
    linkedinUrl: { type: String, trim: true, maxlength: 300, default: '' },
    logoUrl: { type: String, trim: true, default: '' },
    logoProvider: { type: String, trim: true, default: 'gstatic-favicon-v2' },
    headquarters: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, maxlength: 100, default: '' },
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
    shortDescription: { type: String, trim: true, maxlength: 400, default: '' },
    detailedDescription: { type: String, trim: true, maxlength: 4000, default: '' },
    source: { type: String, trim: true, default: 'Campus Placement Cell' },
    sourceProvider: { type: String, trim: true, maxlength: 120, default: 'ASCENDRA Catalog' },
    sourceRecordId: { type: String, trim: true, maxlength: 120, default: '', index: true },
    sourceUrl: { type: String, trim: true, maxlength: 500, default: '' },
    dataClassification: {
      type: String,
      enum: COMPANY_DATA_CLASSIFICATIONS,
      default: 'admin_added',
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: COMPANY_VERIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    verificationNotes: { type: String, trim: true, maxlength: 600, default: '' },
    verifiedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lastUpdated: { type: Date, default: Date.now },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

companySchema.pre('save', function syncDerivedCompanyFields(next) {
  if (!this.normalizedName && this.name) {
    this.normalizedName = normalizeCompanyName(this.name);
  } else if (this.isModified('name')) {
    this.normalizedName = normalizeCompanyName(this.name);
  }
  if (!this.shortDescription && this.description) {
    this.shortDescription = this.description.slice(0, 380);
  } else if (!this.description && this.shortDescription) {
    this.description = this.shortDescription;
  }
  if (this.isSample) {
    this.dataClassification = 'demo_data';
  }
  if (this.domain) {
    this.domain = this.domain
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .trim();
  }
  next();
});

companySchema.index({ collegeId: 1, name: 1 }, { unique: true });
companySchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { isGlobalCatalog: true, slug: { $gt: '' } } }
);
companySchema.index({ collegeId: 1, averagePackageLpa: -1 });
companySchema.index({ isGlobalCatalog: 1, name: 1 });
companySchema.index({ categories: 1, name: 1 });
companySchema.index({ domain: 1, isGlobalCatalog: 1 });
companySchema.index({ normalizedName: 1, isGlobalCatalog: 1 });
companySchema.index({ dataClassification: 1, verificationStatus: 1 });
companySchema.index({ sourceProvider: 1, sourceRecordId: 1 });

export const Company = mongoose.model('Company', companySchema);
