import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  Connection,
  Notification,
  Post,
  POST_TYPES,
  PostComment,
  User,
} from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/regex.js';
import { serializeUser } from '../utils/serializeUser.js';

const router = express.Router();

const createPostSchema = z.object({
  postType: z.enum(POST_TYPES).default('update'),
  title: z.string().trim().max(180).optional().default(''),
  content: z.string().trim().min(5, 'Post must be at least 5 characters').max(3000),
  tags: z.array(z.string().trim().min(1).max(40)).max(8).optional().default([]),
  companyName: z.string().trim().max(140).optional().default(''),
  visibility: z.enum(['public', 'college']).default('public'),
});

const commentSchema = z.object({
  content: z.string().trim().min(2, 'Comment cannot be empty').max(1000),
});

const connectSchema = z.object({
  recipientId: z.string().trim().min(1),
  isMentorshipRequest: z.boolean().optional().default(false),
  note: z.string().trim().max(400).optional().default(''),
});

const respondConnectionSchema = z.object({
  action: z.enum(['accept', 'reject']),
});

// Searchable Student & Alumni Directory
router.get('/directory', optionalAuth, async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12, 50);
    const { search, category = 'all', collegeId = 'all', department, openToMentor } = req.query;

    const filter = {
      isActive: true,
      role: { $in: ['incoming_student', 'student', 'alumni'] },
      'privacySettings.profileVisibility': { $ne: 'connections' },
    };

    if (category === 'incoming_student') filter.role = 'incoming_student';
    else if (category === 'current_student' || category === 'student') filter.role = 'student';
    else if (category === 'alumni') filter.role = 'alumni';

    if (collegeId && collegeId !== 'all' && mongoose.isValidObjectId(collegeId)) {
      filter.collegeId = collegeId;
    }
    if (department && department !== 'all') {
      filter.$or = [
        { department: { $regex: escapeRegex(department), $options: 'i' } },
        { interestedDepartment: { $regex: escapeRegex(department), $options: 'i' } },
      ];
    }
    if (openToMentor === 'true') {
      filter.isOpenToMentor = true;
    }
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      const cond = [
        { name: rx },
        { headline: rx },
        { department: rx },
        { currentCompany: rx },
        { currentJobRole: rx },
        { skills: rx },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: cond }];
        delete filter.$or;
      } else {
        filter.$or = cond;
      }
    }

    const [members, total] = await Promise.all([
      User.find(filter)
        .populate('collegeId', 'name code city state logoUrl')
        .populate('interestedCollegeIds', 'name code city')
        .sort({ isOpenToMentor: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    let connectionMap = new Map();
    if (req.user) {
      const memberIds = members.map((m) => m._id);
      const conns = await Connection.find({
        $or: [
          { requesterId: req.user._id, recipientId: { $in: memberIds } },
          { recipientId: req.user._id, requesterId: { $in: memberIds } },
        ],
      }).lean();
      for (const c of conns) {
        const otherId =
          c.requesterId.toString() === req.user._id.toString()
            ? c.recipientId.toString()
            : c.requesterId.toString();
        connectionMap.set(otherId, { id: c._id.toString(), status: c.status });
      }
    }

    res.json({
      success: true,
      data: {
        items: members.map((m) => {
          const mid = m._id.toString();
          const conn = connectionMap.get(mid);
          return {
            ...serializeUser(m, { includePrivate: false }),
            connectionStatus:
              req.user?._id?.toString() === mid ? 'self' : conn?.status || 'none',
            connectionId: conn?.id || null,
          };
        }),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Community Feed
router.get('/posts', optionalAuth, async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const { postType = 'all', company, collegeId = 'all', search, authorId } = req.query;

    const filter = { moderationStatus: 'active' };
    if (!req.user) {
      filter.visibility = 'public';
    } else if (req.collegeId) {
      filter.$or = [{ visibility: 'public' }, { collegeId: req.collegeId }];
    } else {
      filter.visibility = 'public';
    }

    if (postType && postType !== 'all') {
      filter.postType = postType;
    }
    if (company) {
      filter.companyName = { $regex: escapeRegex(company), $options: 'i' };
    }
    if (collegeId && collegeId !== 'all' && mongoose.isValidObjectId(collegeId)) {
      filter.collegeId = collegeId;
    }
    if (authorId && mongoose.isValidObjectId(authorId)) {
      filter.authorId = authorId;
    }
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      const cond = [{ title: rx }, { content: rx }, { companyName: rx }, { tags: rx }];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: cond }];
        delete filter.$or;
      } else {
        filter.$or = cond;
      }
    }

    const [posts, total] = await Promise.all([
      Post.find(filter)
        .populate('authorId', 'name role userCategory headline avatarUrl department graduationYear currentCompany currentJobRole isOpenToMentor')
        .populate('collegeId', 'name code city')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Post.countDocuments(filter),
    ]);

    const viewerId = req.user?._id?.toString() || '';

    res.json({
      success: true,
      data: {
        items: posts.map((p) => ({
          id: p._id.toString(),
          postType: p.postType,
          title: p.title || '',
          content: p.content,
          tags: p.tags || [],
          companyName: p.companyName || '',
          visibility: p.visibility,
          likesCount: p.likes?.length || 0,
          hasLiked: Boolean(viewerId && (p.likes || []).some((id) => id.toString() === viewerId)),
          commentCount: p.commentCount || 0,
          createdAt: p.createdAt,
          isOwner: Boolean(viewerId && p.authorId?._id?.toString() === viewerId),
          author: p.authorId
            ? {
                id: p.authorId._id.toString(),
                name: p.authorId.name,
                role: p.authorId.role,
                userCategory: p.authorId.userCategory,
                headline: p.authorId.headline || '',
                avatarUrl: p.authorId.avatarUrl || '',
                department: p.authorId.department || '',
                graduationYear: p.authorId.graduationYear || null,
                currentCompany: p.authorId.currentCompany || '',
                currentJobRole: p.authorId.currentJobRole || '',
                isOpenToMentor: Boolean(p.authorId.isOpenToMentor),
              }
            : null,
          college: p.collegeId
            ? {
                id: p.collegeId._id.toString(),
                name: p.collegeId.name,
                code: p.collegeId.code,
                city: p.collegeId.city,
              }
            : null,
        })),
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/posts', requireAuth, validate({ body: createPostSchema }), async (req, res, next) => {
  try {
    const visibility =
      req.body.visibility === 'college' && !req.collegeId ? 'public' : req.body.visibility;

    const created = await Post.create({
      authorId: req.user._id,
      collegeId: req.collegeId || null,
      postType: req.body.postType,
      title: req.body.title,
      content: req.body.content,
      tags: req.body.tags,
      companyName: req.body.companyName,
      visibility,
    });

    const populated = await Post.findById(created._id)
      .populate('authorId', 'name role userCategory headline avatarUrl department graduationYear currentCompany currentJobRole isOpenToMentor')
      .populate('collegeId', 'name code city')
      .lean();

    res.status(201).json({
      success: true,
      data: {
        ...populated,
        id: populated._id.toString(),
        likesCount: 0,
        hasLiked: false,
        commentCount: 0,
        isOwner: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/posts/:id/like', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw Errors.badRequest('Invalid post id.');
    const post = await Post.findOne({ _id: req.params.id, moderationStatus: 'active' });
    if (!post) throw Errors.notFound('Post not found.');

    const uid = req.user._id.toString();
    const liked = post.likes.some((id) => id.toString() === uid);
    if (liked) {
      post.likes = post.likes.filter((id) => id.toString() !== uid);
    } else {
      post.likes.push(req.user._id);
      if (post.authorId.toString() !== uid) {
        await Notification.create({
          collegeId: post.collegeId || null,
          userId: post.authorId,
          title: 'New endorsement on your community post',
          message: `${req.user.name} liked your post "${post.title || post.content.slice(0, 40)}".`,
          type: 'like',
          link: '/community',
        });
      }
    }
    await post.save();
    res.json({ success: true, data: { likesCount: post.likes.length, hasLiked: !liked } });
  } catch (err) {
    next(err);
  }
});

router.get('/posts/:id/comments', optionalAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw Errors.badRequest('Invalid post id.');
    const comments = await PostComment.find({
      postId: req.params.id,
      moderationStatus: 'active',
    })
      .populate('authorId', 'name role userCategory avatarUrl currentCompany currentJobRole')
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      success: true,
      data: comments.map((c) => ({
        id: c._id.toString(),
        content: c.content,
        createdAt: c.createdAt,
        author: c.authorId
          ? {
              id: c.authorId._id.toString(),
              name: c.authorId.name,
              role: c.authorId.role,
              userCategory: c.authorId.userCategory,
              avatarUrl: c.authorId.avatarUrl || '',
            }
          : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/posts/:id/comments',
  requireAuth,
  validate({ body: commentSchema }),
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) throw Errors.badRequest('Invalid post id.');
      const post = await Post.findOne({ _id: req.params.id, moderationStatus: 'active' });
      if (!post) throw Errors.notFound('Post not found.');

      const comment = await PostComment.create({
        postId: post._id,
        authorId: req.user._id,
        content: req.body.content,
      });

      post.commentCount = (post.commentCount || 0) + 1;
      await post.save();

      if (post.authorId.toString() !== req.user._id.toString()) {
        await Notification.create({
          collegeId: post.collegeId || null,
          userId: post.authorId,
          title: 'New comment on your community post',
          message: `${req.user.name} commented on your post.`,
          type: 'comment',
          link: '/community',
        });
      }

      const populated = await PostComment.findById(comment._id)
        .populate('authorId', 'name role userCategory avatarUrl')
        .lean();

      res.status(201).json({
        success: true,
        data: {
          id: populated._id.toString(),
          content: populated.content,
          createdAt: populated.createdAt,
          author: populated.authorId
            ? {
                id: populated.authorId._id.toString(),
                name: populated.authorId.name,
                role: populated.authorId.role,
                userCategory: populated.authorId.userCategory,
                avatarUrl: populated.authorId.avatarUrl || '',
              }
            : null,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/posts/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw Errors.badRequest('Invalid post id.');
    const post = await Post.findById(req.params.id);
    if (!post) throw Errors.notFound('Post not found.');

    const isOwner = post.authorId.toString() === req.user._id.toString();
    const isSuper = req.user.role === 'superadmin';
    const isCollegeAdmin =
      req.user.role === 'admin' &&
      req.collegeId &&
      post.collegeId?.toString() === req.collegeId.toString();

    if (!isOwner && !isSuper && !isCollegeAdmin) {
      throw Errors.forbidden('You do not have permission to delete this post.');
    }

    await PostComment.deleteMany({ postId: post._id });
    await Post.deleteOne({ _id: post._id });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Connections & Mentorship Requests
router.get('/connections', requireAuth, async (req, res, next) => {
  try {
    const connections = await Connection.find({
      $or: [{ requesterId: req.user._id }, { recipientId: req.user._id }],
    })
      .populate('requesterId', 'name role userCategory headline avatarUrl department currentCompany currentJobRole collegeId')
      .populate('recipientId', 'name role userCategory headline avatarUrl department currentCompany currentJobRole collegeId')
      .sort({ updatedAt: -1 })
      .lean();

    const uid = req.user._id.toString();
    res.json({
      success: true,
      data: connections.map((c) => {
        const isIncoming = c.recipientId?._id?.toString() === uid;
        const peer = isIncoming ? c.requesterId : c.recipientId;
        return {
          id: c._id.toString(),
          status: c.status,
          direction: isIncoming ? 'incoming' : 'outgoing',
          isMentorshipRequest: Boolean(c.isMentorshipRequest),
          note: c.note || '',
          createdAt: c.createdAt,
          peer: peer
            ? {
                id: peer._id.toString(),
                name: peer.name,
                role: peer.role,
                userCategory: peer.userCategory,
                headline: peer.headline || '',
                avatarUrl: peer.avatarUrl || '',
                department: peer.department || '',
                currentCompany: peer.currentCompany || '',
                currentJobRole: peer.currentJobRole || '',
              }
            : null,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/connections',
  requireAuth,
  validate({ body: connectSchema }),
  async (req, res, next) => {
    try {
      const { recipientId, isMentorshipRequest, note } = req.body;
      if (!mongoose.isValidObjectId(recipientId)) {
        throw Errors.badRequest('Invalid recipient id.');
      }
      if (recipientId === req.user._id.toString()) {
        throw Errors.badRequest('You cannot connect with yourself.');
      }

      const recipient = await User.findOne({ _id: recipientId, isActive: true });
      if (!recipient) {
        throw Errors.notFound('Member not found.');
      }

      if (isMentorshipRequest && recipient.privacySettings?.allowMentorshipRequests === false) {
        throw Errors.forbidden('This member is currently not accepting mentorship requests.');
      }

      const existing = await Connection.findOne({
        $or: [
          { requesterId: req.user._id, recipientId: recipient._id },
          { requesterId: recipient._id, recipientId: req.user._id },
        ],
      });

      if (existing) {
        return res.json({
          success: true,
          data: { id: existing._id.toString(), status: existing.status },
        });
      }

      const created = await Connection.create({
        requesterId: req.user._id,
        recipientId: recipient._id,
        isMentorshipRequest: Boolean(isMentorshipRequest),
        note,
      });

      await Notification.create({
        collegeId: recipient.collegeId || null,
        userId: recipient._id,
        title: isMentorshipRequest ? 'New mentorship request' : 'New connection request',
        message: `${req.user.name} would like to connect with you on ASCENDRA.`,
        type: isMentorshipRequest ? 'mentorship' : 'connection',
        link: '/community',
      });

      res.status(201).json({
        success: true,
        data: { id: created._id.toString(), status: created.status },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/connections/:id',
  requireAuth,
  validate({ body: respondConnectionSchema }),
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) throw Errors.badRequest('Invalid connection id.');
      const conn = await Connection.findById(req.params.id);
      if (!conn) throw Errors.notFound('Connection request not found.');

      if (conn.recipientId.toString() !== req.user._id.toString()) {
        throw Errors.forbidden('Only the recipient can respond to this request.');
      }

      conn.status = req.body.action === 'accept' ? 'accepted' : 'rejected';
      conn.acceptedAt = conn.status === 'accepted' ? new Date() : null;
      await conn.save();

      if (conn.status === 'accepted') {
        await Notification.create({
          collegeId: req.collegeId || null,
          userId: conn.requesterId,
          title: 'Connection request accepted',
          message: `${req.user.name} accepted your connection request.`,
          type: 'connection',
          link: '/community',
        });
      }

      res.json({ success: true, data: { id: conn._id.toString(), status: conn.status } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
