import mongoose from 'mongoose';

const roundSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    driveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlacementDrive',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    type: {
      type: String,
      enum: ['aptitude', 'coding', 'technical', 'hr', 'group_discussion'],
      default: 'technical',
    },
    order: { type: Number, required: true, min: 1 },
    scheduledAt: { type: Date },
    durationMinutes: { type: Number, min: 5, default: 60 },
    instructions: { type: String, trim: true, maxlength: 1000 },
    source: { type: String, trim: true, default: 'Campus Placement Cell' },
    lastUpdated: { type: Date, default: Date.now },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

roundSchema.index({ collegeId: 1, driveId: 1, order: 1 });

export const Round = mongoose.model('Round', roundSchema);
