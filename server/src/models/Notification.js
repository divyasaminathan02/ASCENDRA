import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'deadline',
  'new_drive',
  'moderation_result',
  'reminder',
  'info',
  'drive',
  'success',
  'warning',
  'connection',
  'mentorship',
  'comment',
  'like',
  'assessment',
];

const notificationSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: false,
      default: null,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 600 },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      default: 'info',
      index: true,
    },
    link: { type: String, trim: true, default: '' },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ collegeId: 1, userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
