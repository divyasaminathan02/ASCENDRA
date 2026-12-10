import mongoose from 'mongoose';

export const VERIFICATION_STATUSES = ['VERIFIED', 'PENDING', 'UNAVAILABLE', 'OUTDATED'];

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
        'official_pdf',
        'placement_cell_submission',
        'nirf_report',
        'other',
      ],
      default: 'official_placement_portal',
    },
    sourceUrl: { type: String, required: true, trim: true, maxlength: 600 },
    publicationDate: { type: Date, default: null },
    academicYear: { type: String, trim: true, default: '' },
    publisher: { type: String, trim: true, default: '' },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    lastVerifiedAt: { type: Date, default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);

sourceDocumentSchema.index({ collegeId: 1, academicYear: -1, title: 1 });

export const SourceDocument = mongoose.model('SourceDocument', sourceDocumentSchema);
