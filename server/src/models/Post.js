import mongoose from 'mongoose';

export const POST_TYPES = [
  'update',
  'experience_share',
  'question',
  'achievement',
  'mentorship_offer',
];

const postSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    postType: {
      type: String,
      enum: POST_TYPES,
      default: 'update',
      index: true,
    },
    title: { type: String, trim: true, maxlength: 180, default: '' },
    content: { type: String, required: true, trim: true, maxlength: 3000 },
    tags: { type: [String], default: [] },
    companyName: { type: String, trim: true, maxlength: 140, default: '' },
    imageUrl: { type: String, trim: true, maxlength: 500, default: '' },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    commentCount: { type: Number, min: 0, default: 0 },
    visibility: {
      type: String,
      enum: ['public', 'college'],
      default: 'public',
      index: true,
    },
    moderationStatus: {
      type: String,
      enum: ['active', 'flagged', 'removed'],
      default: 'active',
      index: true,
    },
    isSample: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

postSchema.index({ moderationStatus: 1, visibility: 1, createdAt: -1 });
postSchema.index({ collegeId: 1, moderationStatus: 1, createdAt: -1 });

export const Post = mongoose.model('Post', postSchema);
