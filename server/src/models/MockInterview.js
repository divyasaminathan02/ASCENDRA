import mongoose from 'mongoose';

const interviewTurnSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    question: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: 'technical' },
    isFollowUp: { type: Boolean, default: false },
    isAiGenerated: { type: Boolean, default: true },
    sourceLabel: { type: String, trim: true, default: 'AI-Generated Practice Question' },
    answer: { type: String, trim: true, default: '' },
    rubricScores: {
      technicalCorrectness: { type: Number, min: 0, max: 10, default: 0 },
      depth: { type: Number, min: 0, max: 10, default: 0 },
      relevance: { type: Number, min: 0, max: 10, default: 0 },
      clarity: { type: Number, min: 0, max: 10, default: 0 },
      communication: { type: Number, min: 0, max: 10, default: 0 },
      problemSolving: { type: Number, min: 0, max: 10, default: 0 },
      specificity: { type: Number, min: 0, max: 10, default: 0 },
      structure: { type: Number, min: 0, max: 10, default: 0 },
    },
    score: { type: Number, min: 0, max: 100, default: 0 },
    explanation: { type: String, trim: true, default: '' },
    strengths: { type: [String], default: [] },
    missingPoints: { type: [String], default: [] },
    suggestedImprovedAnswer: { type: String, trim: true, default: '' },
    areasToPractice: { type: [String], default: [] },
    answeredAt: { type: Date },
  },
  { _id: false }
);

const mockInterviewSchema = new mongoose.Schema(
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
    targetRole: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true, default: 'General Practice' },
    type: {
      type: String,
      enum: ['technical', 'hr', 'system_design', 'behavioral', 'project', 'problem_solving'],
      default: 'technical',
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    questionCount: { type: Number, min: 1, max: 12, default: 5 },
    durationMinutes: { type: Number, min: 5, max: 90, default: 20 },
    status: {
      type: String,
      enum: ['scheduled', 'in_progress', 'completed'],
      default: 'in_progress',
      index: true,
    },
    ragSources: [
      {
        sourceType: { type: String, trim: true },
        title: { type: String, trim: true },
        snippet: { type: String, trim: true },
        _id: false,
      },
    ],
    turns: { type: [interviewTurnSchema], default: [] },
    overallScore: { type: Number, min: 0, max: 100 },
    technicalScore: { type: Number, min: 0, max: 100 },
    communicationScore: { type: Number, min: 0, max: 100 },
    feedbackSummary: { type: String, trim: true },
    strengths: { type: [String], default: [] },
    areasToImprove: { type: [String], default: [] },
    suggestedTasks: { type: [String], default: [] },
    aiMode: { type: String, enum: ['gemini', 'fallback', 'sample'], default: 'fallback' },
    endedAt: { type: Date },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

mockInterviewSchema.index({ collegeId: 1, userId: 1, status: 1, createdAt: -1 });

export const MockInterview = mongoose.model('MockInterview', mockInterviewSchema);
