import mongoose from 'mongoose';

const bulletImprovementSchema = new mongoose.Schema(
  {
    original: { type: String, trim: true },
    improved: { type: String, trim: true },
    actionVerb: { type: String, trim: true },
    reason: { type: String, trim: true },
  },
  { _id: false }
);

const resumeReportSchema = new mongoose.Schema(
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
    fileName: { type: String, required: true, trim: true },
    fileSizeBytes: { type: Number, min: 0 },
    extractedTextSnippet: { type: String, maxlength: 8000 },
    targetRole: { type: String, trim: true, default: 'Software Engineer' },
    jobDescriptionSnippet: { type: String, maxlength: 2000, default: '' },
    overallScore: { type: Number, min: 0, max: 100, required: true },
    atsScore: { type: Number, min: 0, max: 100, default: 0 },
    atsFormulaBreakdown: {
      keywordMatch: { type: Number, min: 0, max: 100, default: 0 },
      impactMetrics: { type: Number, min: 0, max: 100, default: 0 },
      sectionCompleteness: { type: Number, min: 0, max: 100, default: 0 },
      readability: { type: Number, min: 0, max: 100, default: 0 },
    },
    sectionsScore: {
      impact: { type: Number, min: 0, max: 100, default: 0 },
      skills: { type: Number, min: 0, max: 100, default: 0 },
      formatting: { type: Number, min: 0, max: 100, default: 0 },
      clarity: { type: Number, min: 0, max: 100, default: 0 },
    },
    overviewSummary: { type: String, trim: true, default: '' },
    detectedSkills: [
      {
        canonical: { type: String, trim: true },
        category: { type: String, trim: true },
        confidence: { type: Number, min: 0, max: 1, default: 1 },
        evidence: { type: String, trim: true, default: '' },
        method: { type: String, enum: ['deterministic', 'gemini'], default: 'deterministic' },
        _id: false,
      },
    ],
    extractedEntities: {
      technicalSkills: { type: [String], default: [] },
      programmingLanguages: { type: [String], default: [] },
      frameworks: { type: [String], default: [] },
      databases: { type: [String], default: [] },
      tools: { type: [String], default: [] },
      projects: { type: [String], default: [] },
      education: { type: [String], default: [] },
      certifications: { type: [String], default: [] },
      internships: { type: [String], default: [] },
      experience: { type: [String], default: [] },
      achievements: { type: [String], default: [] },
    },
    projectRelevanceNotes: { type: [String], default: [] },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    missingKeywords: { type: [String], default: [] },
    bulletImprovements: { type: [bulletImprovementSchema], default: [] },
    weakDescriptions: { type: [String], default: [] },
    missingSections: { type: [String], default: [] },
    formattingChecks: [
      {
        check: { type: String, trim: true },
        passed: { type: Boolean, default: true },
        note: { type: String, trim: true },
        _id: false,
      },
    ],
    aiMode: { type: String, enum: ['gemini', 'fallback', 'sample'], default: 'fallback' },
    source: { type: String, trim: true, default: 'AI Resume Analyzer' },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

resumeReportSchema.index({ collegeId: 1, userId: 1, createdAt: -1 });

export const ResumeReport = mongoose.model('ResumeReport', resumeReportSchema);
