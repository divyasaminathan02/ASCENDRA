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
    const user = await User.findById(decoded.sub).populate('collegeId', 'name code city isSample');

    if (!user || !user.isActive) {
      throw Errors.unauthorized('User account is inactive or no longer exists');
    }

    req.user = user;
    req.collegeId = user.collegeId?._id || user.collegeId;
    next();
  } catch (err) {
    next(err);
  }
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
 * Ensures all database queries are scoped to the authenticated user's collegeId.
 * Superadmins may optionally pass a collegeId query param when using superadmin endpoints,
 * otherwise every standard endpoint filters strictly by req.collegeId.
 */
export function scopeCollege(req, _res, next) {
  if (!req.user || !req.collegeId) {
    return next(Errors.unauthorized('College scope missing'));
  }
  req.collegeFilter = { collegeId: req.collegeId };
  return next();
}
