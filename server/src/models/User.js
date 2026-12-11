import mongoose from 'mongoose';

export const USER_ROLES = ['incoming_student', 'student', 'alumni', 'admin', 'superadmin'];
export const USER_CATEGORIES = [
  'incoming_student',
  'current_student',
  'alumni',
  'admin',
  'superadmin',
];

export function roleToCategory(role) {
  if (role === 'student') return 'current_student';
  if (USER_CATEGORIES.includes(role)) return role;
  return 'current_student';
}

const refreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const educationEntrySchema = new mongoose.Schema(
  {
    collegeName: { type: String, required: true, trim: true, maxlength: 160 },
    degree: { type: String, trim: true, maxlength: 100, default: '' },
    department: { type: String, trim: true, maxlength: 100, default: '' },
    startYear: { type: Number, min: 1980, max: 2040 },
    endYear: { type: Number, min: 1980, max: 2045 },
    grade: { type: String, trim: true, maxlength: 40, default: '' },
  },
  { _id: true }
);

const projectEntrySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 600, default: '' },
    techStack: { type: [String], default: [] },
    url: { type: String, trim: true, maxlength: 250, default: '' },
  },
  { _id: true }
);

const certificationEntrySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    issuer: { type: String, trim: true, maxlength: 140, default: '' },
    year: { type: Number, min: 1990, max: 2040 },
    credentialUrl: { type: String, trim: true, maxlength: 250, default: '' },
  },
  { _id: true }
);

const internshipEntrySchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true, maxlength: 140 },
    role: { type: String, trim: true, maxlength: 120, default: '' },
    duration: { type: String, trim: true, maxlength: 80, default: '' },
    description: { type: String, trim: true, maxlength: 600, default: '' },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: false,
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'student',
      index: true,
    },
    userCategory: {
      type: String,
      enum: USER_CATEGORIES,
      default: function () {
        return roleToCategory(this.role);
      },
      index: true,
    },
    avatarUrl: { type: String, trim: true, default: '' },
    coverImageUrl: { type: String, trim: true, default: '' },
    headline: { type: String, trim: true, maxlength: 180, default: '' },
    location: { type: String, trim: true, maxlength: 120, default: '' },

    // Incoming student fields
    interestedCollegeIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'College' }],
    interestedDegree: { type: String, trim: true, maxlength: 100, default: '' },
    interestedDepartment: { type: String, trim: true, maxlength: 100, default: '' },
    expectedAdmissionYear: { type: Number, min: 2020, max: 2040 },

    // Current student & Alumni academic fields
    degree: { type: String, trim: true, maxlength: 100, default: '' },
    department: { type: String, trim: true, default: '' },
    admissionYear: { type: Number, min: 1980, max: 2040 },
    graduationYear: { type: Number, min: 1980, max: 2040 },
    currentAcademicYear: { type: String, trim: true, maxlength: 40, default: '' },
    currentSemester: { type: String, trim: true, maxlength: 40, default: '' },
    cgpa: { type: Number, min: 0, max: 10 },

    // Alumni employment & mentorship details
    currentCompany: { type: String, trim: true, maxlength: 140, default: '' },
    currentJobRole: { type: String, trim: true, maxlength: 120, default: '' },
    isOpenToMentor: { type: Boolean, default: false, index: true },
    mentorshipTopics: { type: [String], default: [] },

    // LinkedIn-style student profile content
    bio: { type: String, trim: true, maxlength: 800, default: '' },
    skills: { type: [String], default: [] },
    targetRoles: { type: [String], default: [] },
    education: { type: [educationEntrySchema], default: [] },
    projects: { type: [projectEntrySchema], default: [] },
    certifications: { type: [certificationEntrySchema], default: [] },
    internships: { type: [internshipEntrySchema], default: [] },
    links: {
      linkedin: { type: String, trim: true, default: '' },
      github: { type: String, trim: true, default: '' },
      portfolio: { type: String, trim: true, default: '' },
      leetcode: { type: String, trim: true, default: '' },
    },

    privacySettings: {
      profileVisibility: {
        type: String,
        enum: ['public', 'college', 'connections'],
        default: 'public',
      },
      showEmailToConnections: { type: Boolean, default: false },
      allowMentorshipRequests: { type: Boolean, default: true },
    },

    themePreference: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'dark',
    },
    readinessScore: { type: Number, min: 0, max: 100, default: 0 },
    dsaProgress: [
      {
        questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
        topic: { type: String, trim: true, required: true },
        status: { type: String, enum: ['todo', 'in_progress', 'done'], default: 'todo' },
        updatedAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    refreshTokens: { type: [refreshTokenSchema], default: [], select: false },
    lastLoginAt: { type: Date },
    alumniVerified: { type: Boolean, default: false, index: true },
    alumniVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    alumniVerifiedAt: { type: Date, default: null },
    suspensionReason: { type: String, trim: true, maxlength: 300, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

userSchema.pre('save', function syncCategory(next) {
  this.userCategory = roleToCategory(this.role);
  next();
});

userSchema.index({ collegeId: 1, role: 1 });
userSchema.index({ collegeId: 1, department: 1, graduationYear: 1 });
userSchema.index({ userCategory: 1, isActive: 1 });

export const User = mongoose.model('User', userSchema);
