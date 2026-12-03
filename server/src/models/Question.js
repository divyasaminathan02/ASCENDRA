import mongoose from 'mongoose';

export const DSA_TOPICS = [
  'arrays',
  'hashing',
  'linked_lists',
  'stacks_queues',
  'trees',
  'graphs',
  'dp',
  'recursion',
  'sorting_searching',
];

const questionSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: true,
      index: true,
    },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    roundId: { type: mongoose.Schema.Types.ObjectId, ref: 'Round' },
    roundType: {
      type: String,
      enum: ['aptitude', 'coding', 'technical', 'hr', 'group_discussion'],
      default: 'coding',
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    prompt: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['dsa', 'system_design', 'core_cs', 'aptitude', 'behavioral', 'hr'],
      default: 'dsa',
      index: true,
    },
    dsaTopic: {
      type: String,
      enum: [...DSA_TOPICS, ''],
      default: '',
      index: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
      index: true,
    },
    tags: { type: [String], default: [] },
    reportedCount: { type: Number, min: 1, default: 1 },
    sampleAnswer: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    source: { type: String, trim: true, default: 'Student & Alumni Reports' },
    lastUpdated: { type: Date, default: Date.now },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

questionSchema.index({ collegeId: 1, category: 1, difficulty: 1 });
questionSchema.index({ collegeId: 1, dsaTopic: 1 });

export const Question = mongoose.model('Question', questionSchema);
