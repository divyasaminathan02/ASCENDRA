import mongoose from 'mongoose';

const departmentSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, trim: true, uppercase: true, maxlength: 20, default: '' },
    degree: { type: String, trim: true, maxlength: 60, default: 'B.Tech' },
    seats: { type: Number, min: 0, default: null },
    hodName: { type: String, trim: true, maxlength: 120, default: '' },
    description: { type: String, trim: true, maxlength: 600, default: '' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

departmentSchema.index({ collegeId: 1, name: 1, degree: 1 }, { unique: true });

export const Department = mongoose.model('Department', departmentSchema);
