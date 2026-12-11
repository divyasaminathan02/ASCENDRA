import mongoose from 'mongoose';

const answerRecordSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    answer: { type: String, trim: true, default: '' },
    isCorrect: { type: Boolean, default: false },
    marksEarned: { type: Number, min: 0, default: 0 },
    maxMarks: { type: Number, min: 1, default: 10 },
  },
  { _id: false }
);

const collegeAssessmentAttemptSchema = new mongoose.Schema(
  {
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CollegeAssessment',
      required: true,
      index: true,
    },
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    answers: { type: [answerRecordSchema], default: [] },
    score: { type: Number, min: 0, required: true },
    maxScore: { type: Number, min: 1, required: true },
    percentage: { type: Number, min: 0, max: 100, required: true },
    timeTakenSeconds: { type: Number, min: 0, default: 0 },
    topicBreakdown: [
      {
        topic: String,
        earned: Number,
        total: Number,
        _id: false,
      },
    ],
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

collegeAssessmentAttemptSchema.index({ assessmentId: 1, studentId: 1 });
collegeAssessmentAttemptSchema.index({ collegeId: 1, submittedAt: -1 });

export const CollegeAssessmentAttempt = mongoose.model(
  'CollegeAssessmentAttempt',
  collegeAssessmentAttemptSchema
);
