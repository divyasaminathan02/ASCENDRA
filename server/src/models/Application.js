import mongoose from 'mongoose';

export const APPLICATION_STAGES = [
  'applied',
  'assessment',
  'technical',
  'hr',
  'selected',
  'rejected',
];

const roundOutcomeSchema = new mongoose.Schema(
  {
    roundName: { type: String, required: true, trim: true },
    outcome: {
      type: String,
      enum: ['pending', 'cleared', 'failed'],
      default: 'pending',
    },
    date: { type: Date },
    notes: { type: String, trim: true, maxlength: 400 },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    driveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlacementDrive',
      index: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      index: true,
    },
    companyName: { type: String, trim: true, default: '' },
    role: { type: String, trim: true, default: '' },
    packageLpa: { type: Number, min: 0, default: 0 },
    status: {
      type: String,
      enum: [
        ...APPLICATION_STAGES,
        'saved',
        'shortlisted',
        'interviewing',
        'offered',
        'withdrawn',
      ],
      default: 'applied',
      index: true,
    },
    currentRound: { type: String, trim: true, default: 'Applied' },
    appliedAt: { type: Date, default: Date.now },
    nextRoundDate: { type: Date },
    reminderAt: { type: Date },
    reminderSent: { type: Boolean, default: false },
    roundOutcomes: { type: [roundOutcomeSchema], default: [] },
    notes: { type: String, trim: true, maxlength: 1500, default: '' },
    resumeReportId: { type: mongoose.Schema.Types.ObjectId, ref: 'ResumeReport' },
    source: { type: String, trim: true, default: 'Student Tracker' },
    lastUpdated: { type: Date, default: Date.now },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

applicationSchema.index(
  { collegeId: 1, studentId: 1, driveId: 1 },
  { unique: true, partialFilterExpression: { driveId: { $type: 'objectId' } } }
);
applicationSchema.index({ collegeId: 1, studentId: 1, status: 1 });

export const Application = mongoose.model('Application', applicationSchema);
