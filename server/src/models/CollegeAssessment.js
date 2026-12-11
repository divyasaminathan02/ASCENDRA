import mongoose from 'mongoose';

const assessmentItemSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true, trim: true, maxlength: 1200 },
    type: {
      type: String,
      enum: ['mcq', 'short', 'coding'],
      default: 'mcq',
    },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, required: true, trim: true, maxlength: 500 },
    topic: { type: String, trim: true, maxlength: 80, default: 'General' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    marks: { type: Number, min: 1, max: 100, default: 10 },
    explanation: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { _id: true }
);

const collegeAssessmentSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, maxlength: 1200, default: '' },
    category: {
      type: String,
      enum: ['technical', 'aptitude', 'coding', 'mixed'],
      default: 'technical',
      index: true,
    },
    scope: {
      type: String,
      enum: ['college', 'global'],
      default: 'college',
      index: true,
    },
    allowedDepartments: { type: [String], default: [] },
    allowedGraduationYears: { type: [Number], default: [] },
    eligibleStudentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    scheduledAt: { type: Date, default: null },
    dueAt: { type: Date, default: null },
    durationMinutes: { type: Number, min: 5, max: 240, default: 30 },
    questions: { type: [assessmentItemSchema], default: [] },
    isPublished: { type: Boolean, default: true, index: true },
    attemptsCount: { type: Number, min: 0, default: 0 },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

collegeAssessmentSchema.index({ scope: 1, collegeId: 1, isPublished: 1, createdAt: -1 });

export const CollegeAssessment = mongoose.model('CollegeAssessment', collegeAssessmentSchema);
