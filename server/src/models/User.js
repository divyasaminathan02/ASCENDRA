import mongoose from 'mongoose';

export const USER_ROLES = ['student', 'alumni', 'admin', 'superadmin'];

const refreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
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
    avatarUrl: { type: String, trim: true, default: '' },
    department: { type: String, trim: true, default: '' },
    graduationYear: { type: Number, min: 1990, max: 2040 },
    cgpa: { type: Number, min: 0, max: 10 },
    bio: { type: String, trim: true, maxlength: 500, default: '' },
    skills: { type: [String], default: [] },
    targetRoles: { type: [String], default: [] },
    links: {
      linkedin: { type: String, trim: true, default: '' },
      github: { type: String, trim: true, default: '' },
      portfolio: { type: String, trim: true, default: '' },
      leetcode: { type: String, trim: true, default: '' },
    },
    themePreference: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'system',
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
    isActive: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

userSchema.index({ collegeId: 1, role: 1 });
userSchema.index({ collegeId: 1, department: 1, graduationYear: 1 });

export const User = mongoose.model('User', userSchema);
