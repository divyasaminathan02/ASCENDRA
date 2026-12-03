import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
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
    studyPlanId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudyPlan', index: true },
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question' },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, maxlength: 1000 },
    category: {
      type: String,
      enum: ['dsa', 'resume', 'mock', 'core_cs', 'english', 'application'],
      default: 'dsa',
    },
    dsaTopic: { type: String, trim: true, default: '' },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'done'],
      default: 'todo',
      index: true,
    },
    dueDate: { type: Date, index: true },
    reminderAt: { type: Date },
    reminderSent: { type: Boolean, default: false },
    estimatedMinutes: { type: Number, min: 5, default: 30 },
    completedAt: { type: Date },
    source: { type: String, trim: true, default: 'Student Task' },
    lastUpdated: { type: Date, default: Date.now },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

taskSchema.index({ collegeId: 1, userId: 1, status: 1, dueDate: 1 });

export const Task = mongoose.model('Task', taskSchema);
