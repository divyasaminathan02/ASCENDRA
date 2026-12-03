import mongoose from 'mongoose';

const aiUsageLogSchema = new mongoose.Schema(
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
    serviceName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    model: { type: String, trim: true, default: '' },
    promptTokens: { type: Number, min: 0, default: 0 },
    completionTokens: { type: Number, min: 0, default: 0 },
    totalTokens: { type: Number, min: 0, default: 0 },
    latencyMs: { type: Number, min: 0, default: 0 },
    status: {
      type: String,
      enum: ['success', 'fallback', 'error'],
      default: 'success',
      index: true,
    },
    usedFallback: { type: Boolean, default: false },
    errorCode: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

aiUsageLogSchema.index({ collegeId: 1, userId: 1, createdAt: -1 });

export const AIUsageLog = mongoose.model('AIUsageLog', aiUsageLogSchema);
