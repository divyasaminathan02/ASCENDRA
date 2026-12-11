import { roleToCategory } from '../models/User.js';

export function serializeExperience(expDoc, viewer) {
  const exp = typeof expDoc.toObject === 'function' ? expDoc.toObject() : expDoc;
  const viewerId = viewer?._id?.toString() || viewer?.id?.toString() || '';
  const authorIdStr = exp.authorId?._id?.toString() || exp.authorId?.toString() || '';
  const isOwner = Boolean(viewerId && authorIdStr && viewerId === authorIdStr);
  const isModerator = ['admin', 'superadmin'].includes(viewer?.role);

  const authorRole = exp.authorId?.role || 'student';
  const hideAuthor = Boolean(exp.isAnonymous && !isOwner && !isModerator);
  const contributionType =
    exp.contributionType ||
    (exp.isVerifiedPost && exp.verificationStatus === 'approved' && authorRole === 'alumni'
      ? 'verified_alumni'
      : 'community');

  return {
    ...exp,
    id: exp._id?.toString(),
    contributionType,
    author: hideAuthor
      ? {
          id: null,
          name: 'Anonymous Student',
          role: authorRole,
          userCategory: roleToCategory(authorRole),
          department: '',
          graduationYear: exp.graduationYear || null,
          currentCompany: '',
          currentJobRole: '',
          avatarUrl: '',
        }
      : {
          id: authorIdStr,
          name: exp.authorId?.name || 'Campus Member',
          role: authorRole,
          userCategory: roleToCategory(authorRole),
          department: exp.authorId?.department || '',
          graduationYear: exp.authorId?.graduationYear || exp.graduationYear || null,
          currentCompany: exp.authorId?.currentCompany || '',
          currentJobRole: exp.authorId?.currentJobRole || '',
          avatarUrl: exp.authorId?.avatarUrl || '',
        },
    college:
      exp.collegeId && typeof exp.collegeId === 'object' && exp.collegeId.name
        ? {
            id: exp.collegeId._id?.toString(),
            name: exp.collegeId.name,
            code: exp.collegeId.code,
            city: exp.collegeId.city,
          }
        : undefined,
    isOwner,
    isVerifiedAlumni: Boolean(
      exp.isVerifiedPost && exp.verificationStatus === 'approved' && authorRole === 'alumni'
    ),
    upvoteCount: exp.upvotes?.length || 0,
    hasUpvoted: Boolean(viewerId && (exp.upvotes || []).some((id) => id.toString() === viewerId)),
    bookmarkCount: exp.bookmarks?.length || 0,
    hasBookmarked: Boolean(
      viewerId && (exp.bookmarks || []).some((id) => id.toString() === viewerId)
    ),
    commentsCount: exp.comments?.length || 0,
    reportsCount: exp.reports?.length || 0,
  };
}

export function applyModerationDecision({
  experience,
  action,
  moderatorId,
  moderatorRole = '',
  reason = '',
  updates = {},
}) {
  if (!['approve', 'reject', 'edit', 'request_correction'].includes(action)) {
    throw new Error(`Unsupported moderation action: ${action}`);
  }

  const authorRole = experience.authorId?.role || 'student';

  if (action === 'edit' && Object.keys(updates).length > 0) {
    if (updates.companyName !== undefined) experience.companyName = updates.companyName;
    if (updates.role !== undefined) experience.role = updates.role;
    if (updates.tips !== undefined) experience.tips = updates.tips;
    if (updates.difficulty !== undefined) experience.difficulty = updates.difficulty;
    if (updates.year !== undefined) experience.year = updates.year;
  }

  if (action === 'approve') {
    experience.verificationStatus = 'approved';
    experience.isVerifiedPost = authorRole === 'alumni';
    experience.contributionType = authorRole === 'alumni' ? 'verified_alumni' : 'official';
    experience.verifiedBy = moderatorId;
  } else if (action === 'reject') {
    experience.verificationStatus = 'rejected';
    experience.isVerifiedPost = false;
    experience.contributionType = 'community';
    experience.verifiedBy = moderatorId;
  } else if (action === 'request_correction') {
    experience.verificationStatus = 'correction_requested';
    experience.isVerifiedPost = false;
    experience.verifiedBy = moderatorId;
  }

  if (reason) {
    experience.moderationNote = reason;
  }
  if (!Array.isArray(experience.reviewHistory)) {
    experience.reviewHistory = [];
  }
  experience.reviewHistory.push({
    action,
    moderatorId,
    moderatorRole,
    reason: reason || `Moderation action: ${action}`,
    reviewedAt: new Date(),
  });
  experience.lastUpdated = new Date();
  return experience;
}
