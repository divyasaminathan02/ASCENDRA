import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { College, Notification, User } from '../models/index.js';
import { env } from '../config/env.js';
import { Errors } from '../utils/AppError.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import {
  generateRandomToken,
  getRefreshCookieOptions,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';
import {
  sendPasswordResetEmailStub,
  sendVerificationEmailStub,
} from '../utils/emailStub.js';
import { serializeUser } from '../utils/serializeUser.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please wait a few minutes and try again.',
    },
  },
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password is too long'),
  collegeId: z.string().trim().optional(),
  collegeCode: z.string().trim().toUpperCase().optional(),
  role: z.enum(['student', 'alumni']).default('student'),
  department: z.string().trim().max(80).optional().default(''),
  graduationYear: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : val),
    z.coerce.number().int().min(1990).max(2040).optional()
  ),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Invalid verification token'),
});

const REFRESH_COOKIE_NAME = 'ascendra_refresh';

async function issueSessionTokens(user, res) {
  const accessToken = signAccessToken(user);
  const { token: refreshToken } = signRefreshToken(user);
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  const userWithTokens = await User.findById(user._id).select('+refreshTokens');
  const now = new Date();
  const activeTokens = (userWithTokens.refreshTokens || []).filter((t) => t.expiresAt > now);
  activeTokens.push({ tokenHash: hashToken(refreshToken), expiresAt });
  userWithTokens.refreshTokens = activeTokens.slice(-5);
  userWithTokens.lastLoginAt = now;
  await userWithTokens.save();

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  return accessToken;
}

// Public college list for registration dropdown
router.get('/colleges', async (_req, res, next) => {
  try {
    const colleges = await College.find({ isActive: true })
      .select('name code city state isSample')
      .sort({ name: 1 })
      .lean();
    res.json({
      success: true,
      data: colleges.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        code: c.code,
        city: c.city,
        state: c.state,
        isSample: Boolean(c.isSample),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', authLimiter, validate({ body: registerSchema }), async (req, res, next) => {
  try {
    const { name, email, password, collegeId, collegeCode, role, department, graduationYear } =
      req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      throw Errors.conflict('An account with this email already exists.');
    }

    let college = null;
    if (collegeId) {
      if (!mongoose.isValidObjectId(collegeId)) {
        throw Errors.badRequest('Please select a valid active college.');
      }
      college = await College.findOne({ _id: collegeId, isActive: true });
    } else if (collegeCode) {
      college = await College.findOne({ code: collegeCode.toUpperCase(), isActive: true });
    } else {
      college = await College.findOne({ isActive: true }).sort({ createdAt: 1 });
    }

    if (!college) {
      throw Errors.badRequest('Please select a valid active college.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const { raw: verifyToken, hash: verifyHash } = generateRandomToken();

    const createdUser = await User.create({
      collegeId: college._id,
      name,
      email,
      passwordHash,
      role,
      department,
      graduationYear,
      readinessScore: 35,
      isEmailVerified: false,
      emailVerificationTokenHash: verifyHash,
      emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const populatedUser = await User.findById(createdUser._id).populate(
      'collegeId',
      'name code city isSample'
    );

    const accessToken = await issueSessionTokens(populatedUser, res);
    const emailPreview = await sendVerificationEmailStub({
      to: populatedUser.email,
      name: populatedUser.name,
      token: verifyToken,
    });

    await Notification.create({
      collegeId: college._id,
      userId: populatedUser._id,
      title: 'Welcome to ASCENDRA!',
      message: 'Complete your profile and upload your resume to unlock your readiness score.',
      type: 'info',
      link: '/profile',
    });

    await recordAudit({
      collegeId: college._id,
      actorId: populatedUser._id,
      actorRole: populatedUser.role,
      action: 'USER_REGISTERED',
      resourceType: 'User',
      resourceId: populatedUser._id,
      req,
    });

    res.status(201).json({
      success: true,
      data: {
        accessToken,
        user: serializeUser(populatedUser),
        ...(env.NODE_ENV !== 'production' ? { verificationPreviewUrl: emailPreview.previewUrl } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, validate({ body: loginSchema }), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email })
      .select('+passwordHash')
      .populate('collegeId', 'name code city isSample');

    if (!user) {
      throw Errors.unauthorized('Incorrect email or password.');
    }

    if (!user.isActive) {
      throw Errors.forbidden('Your account has been deactivated by your placement office.');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw Errors.unauthorized('Incorrect email or password.');
    }

    const accessToken = await issueSessionTokens(user, res);

    await recordAudit({
      collegeId: user.collegeId?._id || user.collegeId,
      actorId: user._id,
      actorRole: user.role,
      action: 'USER_LOGIN',
      resourceType: 'User',
      resourceId: user._id,
      req,
    });

    res.json({
      success: true,
      data: {
        accessToken,
        user: serializeUser(user),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!incomingToken) {
      throw Errors.unauthorized('No refresh session found.');
    }

    const decoded = verifyRefreshToken(incomingToken);
    const tokenHash = hashToken(incomingToken);

    const user = await User.findById(decoded.sub)
      .select('+refreshTokens')
      .populate('collegeId', 'name code city isSample');

    if (!user || !user.isActive) {
      res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
      throw Errors.unauthorized('Session is no longer valid.');
    }

    const now = new Date();
    const matchingEntry = (user.refreshTokens || []).find(
      (entry) => entry.tokenHash === tokenHash && entry.expiresAt > now
    );

    if (!matchingEntry) {
      // Possible token reuse: clear stored tokens and force fresh sign-in
      user.refreshTokens = [];
      await user.save();
      res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
      throw Errors.unauthorized('Refresh session expired or revoked. Please sign in again.');
    }

    // Rotate refresh token
    const { token: newRefreshToken } = signRefreshToken(user);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
    user.refreshTokens = user.refreshTokens
      .filter((entry) => entry.tokenHash !== tokenHash && entry.expiresAt > now)
      .concat({ tokenHash: hashToken(newRefreshToken), expiresAt })
      .slice(-5);
    await user.save();

    res.cookie(REFRESH_COOKIE_NAME, newRefreshToken, getRefreshCookieOptions());
    const accessToken = signAccessToken(user);

    res.json({
      success: true,
      data: {
        accessToken,
        user: serializeUser(user),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (incomingToken) {
      try {
        const decoded = verifyRefreshToken(incomingToken);
        const tokenHash = hashToken(incomingToken);
        await User.updateOne(
          { _id: decoded.sub },
          { $pull: { refreshTokens: { tokenHash } } }
        );
      } catch {
        // Ignore expired/invalid token on logout
      }
    }

    res.clearCookie(REFRESH_COOKIE_NAME, {
      ...getRefreshCookieOptions(),
      maxAge: undefined,
    });

    res.json({ success: true, data: { message: 'Signed out successfully.' } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/forgot-password',
  authLimiter,
  validate({ body: forgotPasswordSchema }),
  async (req, res, next) => {
    try {
      const { email } = req.body;
      const user = await User.findOne({ email });
      let devPreviewUrl = null;

      if (user && user.isActive) {
        const { raw, hash } = generateRandomToken();
        user.passwordResetTokenHash = hash;
        user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
        await user.save();

        const preview = await sendPasswordResetEmailStub({
          to: user.email,
          name: user.name,
          token: raw,
        });
        devPreviewUrl = preview.previewUrl;
      }

      res.json({
        success: true,
        data: {
          message:
            'If an account exists for that email, we prepared password reset instructions.',
          ...(env.NODE_ENV !== 'production' && devPreviewUrl ? { devPreviewUrl } : {}),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/reset-password',
  authLimiter,
  validate({ body: resetPasswordSchema }),
  async (req, res, next) => {
    try {
      const { token, password } = req.body;
      const tokenHash = hashToken(token);

      const user = await User.findOne({
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      }).select('+passwordResetTokenHash +passwordResetExpiresAt +refreshTokens');

      if (!user) {
        throw Errors.badRequest('This reset link is invalid or has expired.', null, 'INVALID_RESET_TOKEN');
      }

      user.passwordHash = await bcrypt.hash(password, 12);
      user.passwordResetTokenHash = undefined;
      user.passwordResetExpiresAt = undefined;
      user.refreshTokens = [];
      await user.save();

      await recordAudit({
        collegeId: user.collegeId,
        actorId: user._id,
        actorRole: user.role,
        action: 'PASSWORD_RESET',
        resourceType: 'User',
        resourceId: user._id,
        req,
      });

      res.json({
        success: true,
        data: { message: 'Password updated! You can now sign in with your new password.' },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/send-verification', requireAuth, async (req, res, next) => {
  try {
    if (req.user.isEmailVerified) {
      return res.json({
        success: true,
        data: { message: 'Your email is already verified.' },
      });
    }

    const { raw, hash } = generateRandomToken();
    await User.updateOne(
      { _id: req.user._id },
      {
        emailVerificationTokenHash: hash,
        emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      }
    );

    const preview = await sendVerificationEmailStub({
      to: req.user.email,
      name: req.user.name,
      token: raw,
    });

    res.json({
      success: true,
      data: {
        message: 'Verification email sent! Check server logs or use the preview link in dev mode.',
        ...(env.NODE_ENV !== 'production' ? { devPreviewUrl: preview.previewUrl } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/verify-email', validate({ body: verifyEmailSchema }), async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.body.token);
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      throw Errors.badRequest(
        'This verification link is invalid or has expired.',
        null,
        'INVALID_VERIFICATION_TOKEN'
      );
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();

    res.json({
      success: true,
      data: { message: 'Email verified! Your ASCENDRA profile is now verified.' },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
