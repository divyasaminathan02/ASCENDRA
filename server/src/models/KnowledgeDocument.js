import mongoose from 'mongoose';

const knowledgeDocumentSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    sourceType: {
      type: String,
      enum: ['company', 'drive', 'question', 'experience', 'curated'],
      required: true,
      index: true,
    },
    sourceId: { type: String, trim: true, default: '', index: true },
    sourceTitle: { type: String, required: true, trim: true, maxlength: 200 },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    companyName: { type: String, trim: true, default: '', index: true },
    role: { type: String, trim: true, default: '', index: true },
    roundType: { type: String, trim: true, default: '', index: true },
    topic: { type: String, trim: true, default: '', index: true },
    difficulty: { type: String, trim: true, default: '' },
    chunkIndex: { type: Number, min: 0, default: 0 },
    content: { type: String, required: true, trim: true, maxlength: 4000 },
    contentHash: { type: String, required: true, trim: true, index: true },
    embedding: { type: [Number], default: [] },
    embeddingModel: { type: String, trim: true, default: '' },
    embeddingDimensions: { type: Number, min: 0, default: 0 },
    embeddingUpdatedAt: { type: Date },
    isApproved: { type: Boolean, default: true, index: true },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

knowledgeDocumentSchema.index({ collegeId: 1, sourceType: 1, sourceId: 1, chunkIndex: 1 });
knowledgeDocumentSchema.index({ collegeId: 1, isApproved: 1, companyName: 1 });

export const KnowledgeDocument = mongoose.model('KnowledgeDocument', knowledgeDocumentSchema);
