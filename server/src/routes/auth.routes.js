import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { College, Notification, getPlatformSettingsDoc, User } from '../models/index.js';
import { env } from '../config/env.js';
import { notifyCollegeAdmins } from '../utils/notifications.js';
import { Errors } from '../utils/AppError.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { escapeRegex } from '../utils/regex.js';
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
  max: env.NODE_ENV === 'production' ? 40 : 200,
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

const optionalNumberField = (min, max) =>
  z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : val),
    z.coerce.number().int().min(min).max(max).optional()
  );

const optionalUrlField = z
  .string()
  .trim()
  .max(250)
  .optional()
  .default('')
  .refine((v) => v === '' || /^https?:\/\/.+/i.test(v), 'URL must start with http:// or https://');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password is too long'),
  role: z.enum(['incoming_student', 'student', 'alumni']).default('student'),
  collegeId: z.string().trim().optional().default(''),
  collegeCode: z.string().trim().toUpperCase().optional(),

  // Incoming Student fields
  interestedCollegeIds: z.array(z.string().trim()).max(10).optional().default([]),
  interestedDegree: z.string().trim().max(100).optional().default(''),
  interestedDepartment: z.string().trim().max(100).optional().default(''),
  expectedAdmissionYear: optionalNumberField(2020, 2040),
  location: z.string().trim().max(120).optional().default(''),

  // Current Student & Alumni fields
  degree: z.string().trim().max(100).optional().default(''),
  department: z.string().trim().max(100).optional().default(''),
  admissionYear: optionalNumberField(1980, 2040),
  graduationYear: optionalNumberField(1980, 2040),
  currentAcademicYear: z.string().trim().max(40).optional().default(''),
  currentSemester: z.string().trim().max(40).optional().default(''),

  // Alumni fields
  currentCompany: z.string().trim().max(140).optional().default(''),
  currentJobRole: z.string().trim().max(120).optional().default(''),
  isOpenToMentor: z.boolean().optional().default(false),
  linkedin: optionalUrlField,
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

// Public searchable college list for registration dropdown and selectors
router.get('/colleges', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const city = String(req.query.city || '').trim();
    const state = String(req.query.state || '').trim();
    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 80));
    const filter = { isActive: true };

    if (search) {
      const rx = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [
        { name: rx },
        { normalizedName: rx },
        { aliases: rx },
        { code: rx },
        { city: rx },
        { state: rx },
        { location: rx },
      ];
    }
    if (city && city !== 'all') {
      filter.city = { $regex: escapeRegex(city), $options: 'i' };
    }
    if (state && state !== 'all') {
      filter.state = { $regex: escapeRegex(state), $options: 'i' };
    }

    const colleges = await College.find(filter)
      .select(
        'name normalizedName aliases code city state country location collegeType degreesOffered logoUrl dataOrigin verificationStatus isSample'
      )
      .sort({ isSample: 1, verificationStatus: 1, name: 1 })
      .limit(limit)
      .lean();

    const seenKeys = new Set();
    const uniqueItems = [];
    for (const c of colleges) {
      const key = (c.normalizedName || c.name.toLowerCase()).trim();
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      uniqueItems.push({
        id: c._id.toString(),
        name: c.name,
        code: c.code,
        city: c.city || '',
        state: c.state || '',
        country: c.country || 'India',
        location: c.location || [c.city, c.state].filter(Boolean).join(', '),
        collegeType: c.collegeType || 'Engineering College',
        degreesOffered: c.degreesOffered || [],
        logoUrl: c.logoUrl || '',
        dataOrigin: c.dataOrigin || (c.isSample ? 'demo_data' : 'officially_verified'),
        verificationStatus: c.verificationStatus || 'VERIFIED',
        isSample: Boolean(c.isSample),
      });
    }

    res.json({
      success: true,
      data: uniqueItems,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', authLimiter, validate({ body: registerSchema }), async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role,
      collegeId,
      collegeCode,
      interestedCollegeIds,
      interestedDegree,
      interestedDepartment,
      expectedAdmissionYear,
      location,
      degree,
      department,
      admissionYear,
      graduationYear,
      currentAcademicYear,
      currentSemester,
      currentCompany,
      currentJobRole,
      isOpenToMentor,
      linkedin,
    } = req.body;

    const settings = await getPlatformSettingsDoc();
    if (!settings.registrationOpen) {
      throw Errors.forbidden('New user registration is temporarily closed by platform administrators.');
    }
    if (role === 'incoming_student' && !settings.allowIncomingStudentRegistration) {
      throw Errors.forbidden('Incoming Student registration is currently disabled by platform administrators.');
    }
    if (role === 'alumni' && !settings.allowAlumniRegistration) {
      throw Errors.forbidden('Alumni registration is currently disabled by platform administrators.');
    }

    const existing = await User.findOne({ email });
    if (existing) {
      throw Errors.conflict('An account with this email already exists.');
    }

    let college = null;
    if (role !== 'incoming_student') {
      if (collegeId) {
        if (!mongoose.isValidObjectId(collegeId)) {
          throw Errors.badRequest('Please select a valid active college.');
        }
        college = await College.findOne({ _id: collegeId, isActive: true });
      } else if (collegeCode) {
        college = await College.findOne({ code: collegeCode.toUpperCase(), isActive: true });
      } else {
        throw Errors.badRequest(
          role === 'alumni'
            ? 'Please select your graduated college.'
            : 'Please select your enrolled college.'
        );
      }

      if (!college) {
        throw Errors.badRequest('Please select a valid active college.');
      }
    }

    const validInterestedCollegeIds = [];
    for (const cid of interestedCollegeIds || []) {
      if (mongoose.isValidObjectId(cid)) {
        const existsCol = await College.exists({ _id: cid, isActive: true });
        if (existsCol) validInterestedCollegeIds.push(cid);
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const { raw: verifyToken, hash: verifyHash } = generateRandomToken();

    const defaultHeadline =
      role === 'incoming_student'
        ? `Incoming ${interestedDegree || 'Engineering'} Student${interestedDepartment ? ` • ${interestedDepartment}` : ''}`
        : role === 'alumni'
          ? `${currentJobRole || 'Alumni'}${currentCompany ? ` at ${currentCompany}` : ''}${college?.name ? ` • ${college.code}` : ''}`
          : `${degree || 'Undergraduate'} Student${department ? ` in ${department}` : ''}${college?.code ? ` • ${college.code}` : ''}`;

    const initialEducation =
      college && role !== 'incoming_student'
        ? [
            {
              collegeName: college.name,
              degree: degree || 'B.Tech',
              department: department || '',
              startYear: admissionYear || undefined,
              endYear: graduationYear || undefined,
            },
          ]
        : [];

    const createdUser = await User.create({
      collegeId: college ? college._id : null,
      name,
      email,
      passwordHash,
      role,
      headline: defaultHeadline,
      location: location || (college ? [college.city, college.state].filter(Boolean).join(', ') : ''),
      interestedCollegeIds: validInterestedCollegeIds,
      interestedDegree,
      interestedDepartment,
      expectedAdmissionYear,
      degree: degree || (role !== 'incoming_student' ? 'B.Tech' : ''),
      department,
      admissionYear,
      graduationYear,
      currentAcademicYear,
      currentSemester,
      currentCompany: role === 'alumni' ? currentCompany : '',
      currentJobRole: role === 'alumni' ? currentJobRole : '',
      isOpenToMentor: role === 'alumni' ? Boolean(isOpenToMentor) : false,
      education: initialEducation,
      links: { linkedin: linkedin || '' },
      readinessScore: role === 'incoming_student' ? 0 : 35,
      isEmailVerified: false,
      emailVerificationTokenHash: verifyHash,
      emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const populatedUser = await User.findById(createdUser._id)
      .populate('collegeId', 'name code city state logoUrl isSample')
      .populate('interestedCollegeIds', 'name code city state logoUrl');

    const accessToken = await issueSessionTokens(populatedUser, res);
    const emailPreview = await sendVerificationEmailStub({
      to: populatedUser.email,
      name: populatedUser.name,
      token: verifyToken,
    });

    await Notification.create({
      collegeId: college ? college._id : null,
      userId: populatedUser._id,
      title: 'Welcome to ASCENDRA!',
      message:
        role === 'incoming_student'
          ? 'Explore colleges, compare historical placement records, and connect with alumni.'
          : role === 'alumni'
            ? 'Share verified interview experiences and mentor current students from your college.'
            : 'Complete your profile, explore company insights, and upload your resume to unlock readiness analytics.',
      type: 'info',
      link: role === 'incoming_student' ? '/colleges' : '/profile',
    });

    if (college && (role === 'student' || role === 'alumni')) {
      await notifyCollegeAdmins(college._id, {
        title: `New ${role === 'alumni' ? 'Alumni' : 'Student'} Registration`,
        message: `${populatedUser.name} registered under ${populatedUser.department || 'your college'}.`,
        type: 'info',
        link: role === 'alumni' ? '/admin/college?tab=alumni' : '/admin/college?tab=students',
      });
    }

    await recordAudit({
      collegeId: college ? college._id : undefined,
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
      .populate('collegeId', 'name code city state logoUrl isSample')
      .populate('interestedCollegeIds', 'name code city state logoUrl');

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
      .populate('collegeId', 'name code city state logoUrl isSample')
      .populate('interestedCollegeIds', 'name code city state logoUrl');

    if (!user || !user.isActive) {
      res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
      throw Errors.unauthorized('Session is no longer valid.');
    }

    const now = new Date();
    const matchingEntry = (user.refreshTokens || []).find(
      (entry) => entry.tokenHash === tokenHash && entry.expiresAt > now
    );

    if (!matchingEntry) {
      user.refreshTokens = [];
      await user.save();
      res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
      throw Errors.unauthorized('Refresh session expired or revoked. Please sign in again.');
    }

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
        // Ignore expired/invalid cookie during logout
      }
    }
    res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
    res.json({ success: true, data: { message: 'Signed out cleanly.' } });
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
      const user = await User.findOne({ email: req.body.email });
      let previewUrl = null;

      if (user) {
        const { raw, hash } = generateRandomToken();
        user.passwordResetTokenHash = hash;
        user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
        await user.save();

        const preview = await sendPasswordResetEmailStub({
          to: user.email,
          name: user.name,
          token: raw,
        });
        previewUrl = preview.previewUrl;
      }

      res.json({
        success: true,
        data: {
          message:
            'If an account exists with that email, we prepared a password reset link for you.',
          ...(env.NODE_ENV !== 'production' && previewUrl ? { resetPreviewUrl: previewUrl } : {}),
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
      const tokenHash = hashToken(req.body.token);
      const user = await User.findOne({
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      });

      if (!user) {
        throw Errors.badRequest('This reset link is invalid or has expired.');
      }

      user.passwordHash = await bcrypt.hash(req.body.password, 12);
      user.passwordResetTokenHash = undefined;
      user.passwordResetExpiresAt = undefined;
      user.refreshTokens = [];
      await user.save();

      await recordAudit({
        collegeId: user.collegeId || undefined,
        actorId: user._id,
        actorRole: user.role,
        action: 'PASSWORD_RESET',
        resourceType: 'User',
        resourceId: user._id,
        req,
      });

      res.json({
        success: true,
        data: { message: 'Your password has been updated. You can now sign in.' },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/send-verification', requireAuth, async (req, res, next) => {
  try {
    if (req.user.isEmailVerified) {
      return res.json({ success: true, data: { message: 'Email is already verified.' } });
    }
    const { raw, hash } = generateRandomToken();
    await User.updateOne(
      { _id: req.user._id },
      {
        $set: {
          emailVerificationTokenHash: hash,
          emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      }
    );

    const preview = await sendVerificationEmailStub({
      to: req.user.email,
      name: req.user.name,
      token: raw,
    });

    return res.json({
      success: true,
      data: {
        message: 'Verification email prepared.',
        ...(env.NODE_ENV !== 'production' ? { verificationPreviewUrl: preview.previewUrl } : {}),
      },
    });
  } catch (err) {
    return next(err);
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
      throw Errors.badRequest('Verification link is invalid or expired.');
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();

    res.json({ success: true, data: { message: 'Email verified successfully. Rise ready!' } });
  } catch (err) {
    next(err);
  }
});

export default router;
