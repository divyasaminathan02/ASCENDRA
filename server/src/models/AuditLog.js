import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      index: true,
    },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String, trim: true },
    action: { type: String, required: true, trim: true, index: true },
    resourceType: { type: String, required: true, trim: true },
    resourceId: { type: String, trim: true },
    outcome: {
      type: String,
      enum: ['success', 'denied', 'failed'],
      default: 'success',
      index: true,
    },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    ipAddress: { type: String, trim: true },
    userAgent: { type: String, trim: true },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

auditLogSchema.index({ collegeId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, action: 1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
