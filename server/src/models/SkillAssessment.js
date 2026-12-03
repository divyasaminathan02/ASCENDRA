import mongoose from 'mongoose';

const assessmentQuestionSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['mcq', 'short', 'scenario', 'coding'],
      default: 'mcq',
    },
    topic: { type: String, required: true, trim: true },
    skill: { type: String, required: true, trim: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, trim: true, default: '' },
    rubric: { type: String, trim: true, default: '' },
    explanation: { type: String, trim: true, default: '' },
    isAiGenerated: { type: Boolean, default: false },
    userAnswer: { type: String, trim: true, default: '' },
    scoreEarned: { type: Number, min: 0, default: 0 },
    maxPoints: { type: Number, min: 1, default: 10 },
    feedback: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const skillAssessmentSchema = new mongoose.Schema(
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
    targetRole: { type: String, trim: true, default: '' },
    topic: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['dsa', 'aptitude', 'cs_fundamentals', 'frontend', 'backend', 'data', 'readiness'],
      default: 'dsa',
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed'],
      default: 'completed',
      index: true,
    },
    questions: { type: [assessmentQuestionSchema], default: [] },
    score: { type: Number, min: 0, required: true },
    maxScore: { type: Number, min: 1, default: 100 },
    accuracyPercent: { type: Number, min: 0, max: 100, default: 0 },
    timeTakenSeconds: { type: Number, min: 0, default: 0 },
    recommendations: { type: [String], default: [] },
    aiMode: { type: String, enum: ['gemini', 'fallback', 'sample'], default: 'fallback' },
    completedAt: { type: Date },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

skillAssessmentSchema.index({ collegeId: 1, userId: 1, category: 1, createdAt: -1 });

export const SkillAssessment = mongoose.model('SkillAssessment', skillAssessmentSchema);
