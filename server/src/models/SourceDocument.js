import mongoose from 'mongoose';

export const VERIFICATION_STATUSES = ['VERIFIED', 'PENDING', 'UNAVAILABLE', 'OUTDATED', 'REJECTED'];

const sourceDocumentSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 240 },
    documentType: {
      type: String,
      enum: [
        'official_placement_portal',
        'annual_placement_report',
        'company_wise_report',
        'department_report',
        'placement_brochure',
        'official_notice',
        'recruitment_announcement',
        'official_pdf',
        'placement_cell_submission',
        'nirf_report',
        'other',
      ],
      default: 'official_placement_portal',
    },
    sourceUrl: { type: String, trim: true, maxlength: 600, default: '' },
    originalFileName: { type: String, trim: true, maxlength: 260, default: '' },
    fileExtension: { type: String, trim: true, lowercase: true, maxlength: 16, default: '' },
    mimeType: { type: String, trim: true, maxlength: 120, default: '' },
    fileSizeBytes: { type: Number, min: 0, default: null },
    fileStoragePath: { type: String, trim: true, maxlength: 500, default: '' },
    fileSha256: { type: String, trim: true, maxlength: 128, default: '' },
    publicationDate: { type: Date, default: null },
    academicYear: { type: String, trim: true, default: '' },
    publisher: { type: String, trim: true, default: '' },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    extractionStatus: {
      type: String,
      enum: ['none', 'extracted', 'reviewed', 'published', 'failed'],
      default: 'none',
      index: true,
    },
    extractedTextPreview: { type: String, maxlength: 12000, default: '' },
    extractedSummary: { type: mongoose.Schema.Types.Mixed, default: null },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    publishedRecordsCount: { type: Number, min: 0, default: 0 },
    lastVerifiedAt: { type: Date, default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

sourceDocumentSchema.index({ collegeId: 1, academicYear: -1, title: 1 });

export const SourceDocument = mongoose.model('SourceDocument', sourceDocumentSchema);
