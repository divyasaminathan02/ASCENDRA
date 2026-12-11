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
  if (!req.collegeId && req.user.role !== 'incoming_student') {
    return next(Errors.unauthorized('College scope missing'));
  }
  req.collegeFilter = req.collegeId ? { collegeId: req.collegeId } : {};
  return next();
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
