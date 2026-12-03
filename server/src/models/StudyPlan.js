import mongoose from 'mongoose';

const studyPlanSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    companyName: { type: String, trim: true, default: '' },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    targetRole: { type: String, trim: true, default: 'Software Engineer' },
    interviewDate: { type: Date },
    targetDate: { type: Date },
    weeklyHours: { type: Number, min: 1, max: 80, default: 12 },
    focusAreas: { type: [String], default: [] },
    progressPercent: { type: Number, min: 0, max: 100, default: 0 },
    status: {
      type: String,
      enum: ['active', 'completed', 'paused'],
      default: 'active',
      index: true,
    },
    source: { type: String, trim: true, default: 'Student Study Plan' },
    lastUpdated: { type: Date, default: Date.now },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

studyPlanSchema.index({ collegeId: 1, userId: 1, status: 1 });

export const StudyPlan = mongoose.model('StudyPlan', studyPlanSchema);
