import mongoose from 'mongoose';

const englishTestResultSchema = new mongoose.Schema(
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
    isPracticeAssessment: { type: Boolean, default: true },
    cefrLevel: {
      type: String,
      enum: ['A2', 'B1', 'B2', 'C1', 'C2'],
      default: 'B2',
    },
    overallScore: { type: Number, min: 0, max: 100, required: true },
    grammarScore: { type: Number, min: 0, max: 100, default: 0 },
    vocabularyScore: { type: Number, min: 0, max: 100, default: 0 },
    readingScore: { type: Number, min: 0, max: 100, default: 0 },
    writingScore: { type: Number, min: 0, max: 100, default: 0 },
    fluencyScore: { type: Number, min: 0, max: 100, default: 0 },
    pronunciationScore: { type: Number, min: 0, max: 100, default: 0 },
    speakingIndicators: {
      wordsPerMinute: { type: Number, min: 0, default: 0 },
      fillerWordsCount: { type: Number, min: 0, default: 0 },
      avgPauseSeconds: { type: Number, min: 0, default: 0 },
      vocabularyVariety: { type: Number, min: 0, max: 100, default: 0 },
      inputMode: { type: String, enum: ['speech', 'typed'], default: 'typed' },
    },
    writingPrompt: { type: String, trim: true, default: '' },
    writingResponse: { type: String, trim: true, maxlength: 4000, default: '' },
    speakingPrompt: { type: String, trim: true, default: '' },
    speakingTranscript: { type: String, trim: true, maxlength: 4000, default: '' },
    promptTopic: { type: String, trim: true },
    feedback: { type: String, trim: true },
    recommendations: { type: [String], default: [] },
    aiMode: { type: String, enum: ['gemini', 'fallback', 'sample'], default: 'fallback' },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

englishTestResultSchema.index({ collegeId: 1, userId: 1, createdAt: -1 });

export const EnglishTestResult = mongoose.model('EnglishTestResult', englishTestResultSchema);
