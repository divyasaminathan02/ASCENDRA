import mongoose from 'mongoose';

const transcriptEntrySchema = new mongoose.Schema(
  {
    speaker: { type: String, enum: ['ai', 'candidate'], required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const questionItemSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    question: { type: String, required: true },
    category: {
      type: String,
      enum: ['hr', 'technical', 'behavioral', 'project', 'general', 'problem_solving', 'system_design'],
      default: 'general',
    },
    skill: { type: String, default: 'General' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    rubric: { type: String, default: '' },
    isFollowUp: { type: Boolean, default: false },
    isAiGenerated: { type: Boolean, default: true },
    sourceLabel: { type: String, default: 'AI-Generated Practice Question' },
    retrievedSources: {
      type: [
        {
          title: String,
          sourceType: String,
          source: String,
          companyName: String,
          snippet: String,
        },
      ],
      default: [],
    },
    askedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const turnTranscriptSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true },
    question: { type: String, required: true },
    transcript: { type: String, default: '' },
    editedTranscript: { type: String, default: '' },
    finalAnswer: { type: String, default: '' },
    inputMode: { type: String, enum: ['voice', 'typed', 'hybrid'], default: 'hybrid' },
    startedAt: { type: Date },
    submittedAt: { type: Date, default: Date.now },
    durationSeconds: { type: Number, min: 0, default: 0 },
    pauseCount: { type: Number, min: 0, default: 0 },
    measurablePauseDurationSeconds: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const turnEvaluationSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true },
    category: { type: String, default: 'general' },
    score: { type: Number, min: 0, max: 100, default: 0 },
    rubricScores: {
      technicalAccuracy: { type: Number, min: 0, max: 10, default: 0 },
      depth: { type: Number, min: 0, max: 10, default: 0 },
      problemSolving: { type: Number, min: 0, max: 10, default: 0 },
      structure: { type: Number, min: 0, max: 10, default: 0 },
      clarity: { type: Number, min: 0, max: 10, default: 0 },
      communication: { type: Number, min: 0, max: 10, default: 0 },
      relevance: { type: Number, min: 0, max: 10, default: 0 },
      specificity: { type: Number, min: 0, max: 10, default: 0 },
      architecture: { type: Number, min: 0, max: 10, default: 0 },
      ownership: { type: Number, min: 0, max: 10, default: 0 },
      tradeOffs: { type: Number, min: 0, max: 10, default: 0 },
    },
    explanation: { type: String, default: '' },
    strengths: { type: [String], default: [] },
    missingPoints: { type: [String], default: [] },
    suggestedImprovements: { type: [String], default: [] },
    strongerExample: { type: String, default: '' },
    areasToPractice: { type: [String], default: [] },
    turnSpeechMetrics: {
      wordsPerMinute: { type: Number, min: 0, default: 0 },
      wordCount: { type: Number, min: 0, default: 0 },
      fillerWordCount: { type: Number, min: 0, default: 0 },
      fillerWordPercent: { type: Number, min: 0, max: 100, default: 0 },
      avgPauseSeconds: { type: Number, min: 0, default: 0 },
      vocabularyVariety: { type: Number, min: 0, max: 100, default: 0 },
    },
  },
  { _id: false }
);

const liveInterviewSessionSchema = new mongoose.Schema(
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
    mockInterviewId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockInterview', index: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    companyName: { type: String, default: 'General Placement Prep' },
    targetRole: { type: String, default: 'Software Engineer' },
    interviewType: {
      type: String,
      enum: ['hr', 'technical', 'behavioral', 'project', 'general'],
      default: 'general',
      index: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    durationMinutes: { type: Number, min: 5, max: 90, default: 20 },
    questionCount: { type: Number, min: 2, max: 12, default: 5 },
    preferredVoice: { type: String, default: '' },
    mode: {
      type: String,
      enum: ['voice', 'text', 'hybrid'],
      default: 'hybrid',
    },
    status: {
      type: String,
      enum: ['configured', 'active', 'paused', 'completed', 'abandoned'],
      default: 'active',
      index: true,
    },
    startedAt: { type: Date, default: Date.now },
    pausedAt: { type: Date },
    endedAt: { type: Date },
    interviewerGreeting: { type: String, default: '' },
    ragSources: {
      type: [
        {
          title: String,
          sourceType: String,
          source: String,
          companyName: String,
          snippet: String,
          score: Number,
        },
      ],
      default: [],
    },
    questions: { type: [questionItemSchema], default: [] },
    transcript: { type: [transcriptEntrySchema], default: [] },
    transcripts: { type: [turnTranscriptSchema], default: [] },
    answerEvaluations: { type: [turnEvaluationSchema], default: [] },
    communicationMetrics: {
      wordsPerMinute: { type: Number, min: 0, default: 0 },
      totalWords: { type: Number, min: 0, default: 0 },
      fillerWordCount: { type: Number, min: 0, default: 0 },
      fillerWordPercent: { type: Number, min: 0, max: 100, default: 0 },
      avgAnswerLengthWords: { type: Number, min: 0, default: 0 },
      speakingDurationSeconds: { type: Number, min: 0, default: 0 },
      measurablePauseDurationSeconds: { type: Number, min: 0, default: 0 },
      avgPauseSeconds: { type: Number, min: 0, default: 0 },
      vocabularyVariety: { type: Number, min: 0, max: 100, default: 0 },
      repeatedWords: {
        type: [{ word: String, count: Number }],
        default: [],
      },
      clarityIndicator: { type: Number, min: 0, max: 100, default: 0 },
      methodologyNote: {
        type: String,
        default:
          'Practice communication metrics measure pace (WPM), filler-word frequency, measurable speaking/pause duration, and lexical variety from the session transcript without accent bias.',
      },
    },
    visualPresentationMetrics: {
      enabled: { type: Boolean, default: false },
      framesAnalyzed: { type: Number, min: 0, default: 0 },
      faceVisibilityPercent: { type: Number, min: 0, max: 100, default: 0 },
      inFramePercent: { type: Number, min: 0, max: 100, default: 0 },
      facingCameraPercent: { type: Number, min: 0, max: 100, default: 0 },
      headStabilityScore: { type: Number, min: 0, max: 100, default: 0 },
      lightingStatus: {
        type: String,
        enum: ['not_measured', 'good', 'dim', 'bright', 'variable'],
        default: 'not_measured',
      },
      smileFrequencyPercent: { type: Number, min: 0, max: 100, default: 0 },
      observations: { type: [String], default: [] },
      limitationsNote: {
        type: String,
        default:
          'Visual presentation observations measure only camera framing, head orientation stability, visibility, and ambient lighting locally in your browser. They never infer emotion, honesty, intelligence, or hiring suitability.',
      },
    },
    consentRecords: {
      cameraConsent: { type: Boolean, default: false },
      micConsent: { type: Boolean, default: false },
      visionConsent: { type: Boolean, default: false },
      recordingConsent: { type: Boolean, default: false },
      transcriptStorageConsent: { type: Boolean, default: true },
      consentedAt: { type: Date },
    },
    screenShareUsed: { type: Boolean, default: false },
    reportSummary: {
      overallAnswerScore: { type: Number, min: 0, max: 100, default: 0 },
      technicalScore: { type: Number, min: 0, max: 100, default: 0 },
      hrBehavioralScore: { type: Number, min: 0, max: 100, default: 0 },
      projectExplanationScore: { type: Number, min: 0, max: 100, default: 0 },
      strongestAreas: { type: [String], default: [] },
      weakestAreas: { type: [String], default: [] },
      priorityImprovements: { type: [String], default: [] },
      recommendedNextSteps: { type: [String], default: [] },
      suggestedTasks: {
        type: [
          {
            title: String,
            topic: String,
            category: String,
            priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
          },
        ],
        default: [],
      },
      aiSummary: { type: String, default: '' },
      generatedAt: { type: Date },
    },
    // Retained for backward compatibility with existing Prompt 1-3 records
    metrics: {
      clarityScore: { type: Number, min: 0, max: 100, default: 0 },
      confidenceScore: { type: Number, min: 0, max: 100, default: 0 },
      relevanceScore: { type: Number, min: 0, max: 100, default: 0 },
      fillerWordsCount: { type: Number, min: 0, default: 0 },
    },
    aiMode: { type: String, enum: ['gemini', 'fallback', 'sample'], default: 'fallback' },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

liveInterviewSessionSchema.index({ collegeId: 1, userId: 1, createdAt: -1 });
liveInterviewSessionSchema.index({ userId: 1, interviewType: 1, createdAt: -1 });

export const LiveInterviewSession = mongoose.model(
  'LiveInterviewSession',
  liveInterviewSessionSchema
);
