import mongoose from 'mongoose';

const postCommentSchema = new mongoose.Schema(
  {
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: true,
      index: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    content: { type: String, required: true, trim: true, maxlength: 1000 },
    moderationStatus: {
      type: String,
      enum: ['active', 'removed'],
      default: 'active',
    },
  },
  { timestamps: true }
);

postCommentSchema.index({ postId: 1, createdAt: 1 });

export const PostComment = mongoose.model('PostComment', postCommentSchema);
