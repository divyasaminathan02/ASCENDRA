import express from 'express';
import { requireAuth, scopeCollege } from '../middleware/auth.js';
import { Notification } from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const router = express.Router();
router.use(requireAuth, scopeCollege);

router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 50);
    const { type, unreadOnly } = req.query;

    const filter = { ...req.collegeFilter, userId: req.user._id };
    if (type && type !== 'all') filter.type = type;
    if (unreadOnly === 'true') filter.isRead = false;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...req.collegeFilter, userId: req.user._id, isRead: false }),
    ]);

    res.json({
      success: true,
      data: {
        notifications: notifications.map((n) => ({ ...n, id: n._id.toString() })),
        unreadCount,
        pagination: buildPaginationMeta({ page, limit, total }),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, ...req.collegeFilter, userId: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!updated) {
      throw Errors.notFound('Notification not found.');
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany(
      { ...req.collegeFilter, userId: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    res.json({ success: true, data: { message: 'All notifications marked as read.' } });
  } catch (err) {
    next(err);
  }
});

export default router;
