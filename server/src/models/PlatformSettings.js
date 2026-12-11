import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 800 },
    audience: {
      type: String,
      enum: ['all', 'students', 'alumni', 'admins'],
      default: 'all',
    },
    active: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const platformSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true, trim: true },
    supportedAcademicYears: {
      type: [String],
      default: ['2022-2023', '2023-2024', '2024-2025', '2025-2026', '2026-2027'],
    },
    supportedDegrees: {
      type: [String],
      default: ['B.Tech', 'B.E.', 'M.Tech', 'Dual Degree', 'MCA', 'B.Sc', 'M.Sc', 'MBA'],
    },
    departmentCategories: {
      type: [String],
      default: [
        'Computer Science',
        'Information Technology',
        'AI and Data Science',
        'Electronics and Communication',
        'Electrical Engineering',
        'Mechanical Engineering',
        'Civil Engineering',
      ],
    },
    industryCategories: {
      type: [String],
      default: [
        'Technology',
        'Consulting',
        'Banking and Finance',
        'Product-based companies',
        'IT Services',
        'Analytics',
        'Artificial Intelligence',
        'Semiconductor and Electronics',
        'Other industries',
      ],
    },
    announcements: { type: [announcementSchema], default: [] },
    registrationOpen: { type: Boolean, default: true },
    allowIncomingStudentRegistration: { type: Boolean, default: true },
    allowAlumniRegistration: { type: Boolean, default: true },
    requireEmailVerification: { type: Boolean, default: false },
    requirePlacementEvidence: { type: Boolean, default: true },
    allowAdminDirectPublish: { type: Boolean, default: true },
    suspensionPolicyNotes: {
      type: String,
      trim: true,
      maxlength: 800,
      default:
        'Accounts may be suspended by platform administrators for spam, fabricated placement claims, or policy violations.',
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const PlatformSettings = mongoose.model('PlatformSettings', platformSettingsSchema);

export async function getPlatformSettingsDoc() {
  let doc = await PlatformSettings.findOne({ key: 'default' });
  if (!doc) {
    doc = await PlatformSettings.create({ key: 'default' });
  }
  return doc;
}
