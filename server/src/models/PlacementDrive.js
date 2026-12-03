import mongoose from 'mongoose';

const placementDriveSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    packageLpa: { type: Number, min: 0, required: true },
    location: { type: String, trim: true, default: 'Hybrid' },
    workMode: {
      type: String,
      enum: ['onsite', 'hybrid', 'remote'],
      default: 'hybrid',
    },
    eligibility: {
      minCgpa: { type: Number, min: 0, max: 10, default: 6.0 },
      departments: { type: [String], default: [] },
      graduationYears: { type: [Number], default: [] },
      maxBacklogs: { type: Number, min: 0, default: 0 },
    },
    status: {
      type: String,
      enum: ['upcoming', 'open', 'ongoing', 'completed', 'cancelled'],
      default: 'open',
      index: true,
    },
    deadline: { type: Date, index: true },
    driveDate: { type: Date },
    description: { type: String, trim: true, maxlength: 2000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    source: { type: String, trim: true, default: 'Campus Placement Cell' },
    lastUpdated: { type: Date, default: Date.now },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

placementDriveSchema.index({ collegeId: 1, status: 1, deadline: 1 });

export const PlacementDrive = mongoose.model('PlacementDrive', placementDriveSchema);
