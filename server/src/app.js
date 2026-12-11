import express from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requireAuth, scopeCollege } from './middleware/auth.js';
import { AppError } from './utils/AppError.js';
import { escapeRegex } from './utils/regex.js';
import { InterviewExperience, PlacementDrive } from './models/index.js';
import authRoutes from './routes/auth.routes.js';
import profileRoutes from './routes/profile.routes.js';
import collegesRoutes from './routes/colleges.routes.js';
import placementsRoutes from './routes/placements.routes.js';
import communityRoutes from './routes/community.routes.js';
import assessmentsRoutes from './routes/assessments.routes.js';
import companiesRoutes from './routes/companies.routes.js';
import drivesRoutes from './routes/drives.routes.js';
import experiencesRoutes from './routes/experiences.routes.js';
import applicationsRoutes from './routes/applications.routes.js';
import plannerRoutes from './routes/planner.routes.js';
import prepRoutes from './routes/prep.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import adminRoutes from './routes/admin.routes.js';
import superadminRoutes from './routes/superadmin.routes.js';
import aiRoutes from './routes/ai.routes.js';
import liveInterviewRoutes from './routes/liveInterview.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          fontSrc: ["'self'", 'https:', 'data:'],
          formAction: ["'self'"],
          frameAncestors: ["'self'"],
          imgSrc: ["'self'", 'https:', 'data:', 'blob:'],
          objectSrc: ["'none'"],
          scriptSrc: ["'self'"],
          scriptSrcAttr: ["'none'"],
          styleSrc: ["'self'", 'https:', "'unsafe-inline'"],
        },
      },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOriginList.includes(origin)) {
          return callback(null, true);
        }
        if (
          env.NODE_ENV !== 'production' &&
          /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new AppError(`Origin ${origin} is not allowed by CORS`, 403, 'CORS_NOT_ALLOWED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests from this IP. Please slow down and try again.',
        },
      },
    })
  );

  app.use(
    pinoHttp({
      logger,
      autoLogging: env.NODE_ENV !== 'test',
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    const readyState = mongoose.connection.readyState;
    const database = dbStates[readyState] || 'unknown';
    const isConnected = readyState === 1;
    const statusCode = !isConnected && env.NODE_ENV === 'production' ? 503 : 200;

    res.status(statusCode).json({
      success: statusCode === 200,
      data: {
        name: 'ASCENDRA API',
        tagline: 'Rise ready.',
        status: isConnected ? 'ok' : 'degraded',
        database,
        geminiConfigured: Boolean(env.GEMINI_API_KEY),
        vectorSearchMode: env.USE_ATLAS_VECTOR_SEARCH ? 'atlas' : 'hybrid-fallback',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.get('/api/search', requireAuth, scopeCollege, async (req, res, next) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q) {
        return res.json({ success: true, data: { drives: [], experiences: [] } });
      }
      const regex = { $regex: escapeRegex(q), $options: 'i' };
      const [drives, experiences] = await Promise.all([
        PlacementDrive.find({
          ...req.collegeFilter,
          $or: [{ title: regex }, { role: regex }],
        })
          .populate('companyId', 'name')
          .limit(5)
          .lean(),
        InterviewExperience.find({
          ...req.collegeFilter,
          $or: [{ companyName: regex }, { role: regex }],
        })
          .limit(5)
          .lean(),
      ]);
      return res.json({ success: true, data: { drives, experiences } });
    } catch (err) {
      return next(err);
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/colleges', collegesRoutes);
  app.use('/api/placements', placementsRoutes);
  app.use('/api/community', communityRoutes);
  app.use('/api/assessments', assessmentsRoutes);
  app.use('/api/companies', companiesRoutes);
  app.use('/api/drives', drivesRoutes);
  app.use('/api/experiences', experiencesRoutes);
  app.use('/api/applications', applicationsRoutes);
  app.use('/api/planner', plannerRoutes);
  app.use('/api/prep', prepRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/superadmin', superadminRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/live-interviews', liveInterviewRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
