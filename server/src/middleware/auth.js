import { User } from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';

export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      throw Errors.unauthorized('Missing access token');
    }

    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub)
      .populate('collegeId', 'name code city state logoUrl isSample')
      .populate('interestedCollegeIds', 'name code city state logoUrl');

    if (!user || !user.isActive) {
      throw Errors.unauthorized('User account is inactive or no longer exists');
    }

    req.user = user;
    req.collegeId = user.collegeId?._id || user.collegeId || null;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return next();
    }
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub)
      .populate('collegeId', 'name code city state logoUrl isSample')
      .populate('interestedCollegeIds', 'name code city state logoUrl');
    if (user && user.isActive) {
      req.user = user;
      req.collegeId = user.collegeId?._id || user.collegeId || null;
    }
  } catch {
    // Public routes continue anonymously when optional token is invalid/expired
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(Errors.unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        Errors.forbidden(
          `This action requires one of the following roles: ${allowedRoles.join(', ')}`
        )
      );
    }
    return next();
  };
}

/**
 * Sets req.collegeFilter cleanly for authenticated users.
 * Incoming students without an enrolled college receive req.collegeFilter = {} so shared discovery,
 * social, and notification endpoints remain functional, while college-only endpoints must use requireEnrolledCollege.
 */
export function scopeCollege(req, _res, next) {
  if (!req.user) {
    return next(Errors.unauthorized('Authentication required'));
  }
  if (req.user.role === 'superadmin') {
    req.collegeId = null;
    req.collegeFilter = {};
    return next();
  }
  const resolvedCollegeId =
    req.collegeId || req.user.collegeId?._id || req.user.collegeId || null;
  if (!resolvedCollegeId && req.user.role !== 'incoming_student') {
    return next(Errors.unauthorized('College scope missing'));
  }
  req.collegeId = resolvedCollegeId;
  req.collegeFilter = resolvedCollegeId ? { collegeId: resolvedCollegeId } : {};
  return next();
}

/**
 * Strict multi-tenant isolation for College Admin routes.
 * Derives college context strictly from authenticated req.user.collegeId and blocks IDOR attempts
 * where an admin tampers with collegeId in query/params/body.
 */
export function requireCollegeAdminScope(req, _res, next) {
  if (!req.user) {
    return next(Errors.unauthorized('Authentication required'));
  }
  if (req.user.role === 'admin') {
    const resolvedCollegeId =
      req.user.collegeId?._id || req.user.collegeId || req.collegeId || null;
    if (!resolvedCollegeId) {
      return next(Errors.forbidden('College Admin account is not bound to an authorized college.'));
    }
    const ownCollegeStr = resolvedCollegeId.toString();
    const supplied =
      req.params?.collegeId || req.query?.collegeId || req.body?.collegeId || null;
    if (supplied && String(supplied) !== ownCollegeStr) {
      return next(
        Errors.forbidden('Cross-college access is not permitted. You may only manage your authorized college.')
      );
    }
    req.collegeId = resolvedCollegeId;
    req.collegeFilter = { collegeId: resolvedCollegeId };
    return next();
  }
  if (req.user.role === 'superadmin') {
    const targetCollegeId = req.query?.collegeId || req.body?.collegeId || req.collegeId || null;
    req.collegeId = targetCollegeId;
    req.collegeFilter = targetCollegeId ? { collegeId: targetCollegeId } : {};
    return next();
  }
  return next(Errors.forbidden('Administrator privileges required.'));
}

export function requireEnrolledCollege(req, _res, next) {
  if (!req.user) {
    return next(Errors.unauthorized());
  }
  if (!req.collegeId) {
    return next(
      Errors.forbidden('This module is available to enrolled students, alumni, and college placement officers.')
    );
  }
  return next();
}
