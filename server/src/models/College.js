import mongoose from 'mongoose';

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
    logoUrl: { type: String, trim: true },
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

collegeSchema.index({ name: 'text', city: 'text', code: 1 });

export const College = mongoose.model('College', collegeSchema);
