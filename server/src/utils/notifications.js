import { Notification, User } from '../models/index.js';

async function createDedupedNotifications(userDocs = [], payload) {
  if (!userDocs.length) return 0;
  const recentCutoff = new Date(Date.now() - 10 * 60 * 1000);
  let inserted = 0;

  for (const recipient of userDocs) {
    const exists = await Notification.exists({
      userId: recipient._id,
      title: payload.title,
      type: payload.type || 'info',
      createdAt: { $gte: recentCutoff },
    });
    if (exists) continue;
    await Notification.create({
      collegeId: payload.collegeId ?? recipient.collegeId ?? null,
      userId: recipient._id,
      title: payload.title,
      message: payload.message,
      type: payload.type || 'info',
      link: payload.link || '',
    });
    inserted += 1;
  }
  return inserted;
}

export async function notifyCollegeAdmins(collegeId, { title, message, type = 'info', link = '/admin/college' }) {
  if (!collegeId) return 0;
  const admins = await User.find({ collegeId, role: 'admin', isActive: true }).select('_id collegeId').lean();
  return createDedupedNotifications(admins, { collegeId, title, message, type, link });
}

export async function notifySuperAdmins({ title, message, type = 'info', link = '/superadmin/colleges', collegeId = null }) {
  const supers = await User.find({ role: 'superadmin', isActive: true }).select('_id collegeId').lean();
  return createDedupedNotifications(supers, { collegeId, title, message, type, link });
}
