import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { LiveInterviewSession } from '../models/index.js';
import { requireAuth, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { audioUpload } from '../middleware/upload.js';
import { Errors } from '../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { transcribeAudioBuffer } from '../services/ai/geminiClient.js';
import {
  compareLiveSessions,
  completeLiveInterviewSession,
  sanitizeVisualMetrics,
  startLiveInterviewSession,
  submitLiveInterviewAnswer,
  syncLiveReportTasks,
} from '../services/ai/liveInterview.service.js';

const router = Router();
router.use(requireAuth, scopeCollege);

const startSchema = z.object({
  companyId: z.string().optional().or(z.literal('')),
  companyName: z.string().trim().max(120).optional().default('General Placement Prep'),
  targetRole: z.string().trim().min(2).max(100).default('Software Engineer'),
  interviewType: z.enum(['hr', 'technical', 'behavioral', 'project', 'general']).default('general'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  durationMinutes: z.number().int().min(5).max(90).default(20),
  questionCount: z.number().int().min(2).max(12).default(5),
  preferredVoice: z.string().max(160).optional().default(''),
  mode: z.enum(['voice', 'text', 'hybrid']).default('hybrid'),
  consentRecords: z.object({
    cameraConsent: z.boolean().default(false),
    micConsent: z.boolean().default(false),
    visionConsent: z.boolean().default(false),
    recordingConsent: z.boolean().default(false),
    transcriptStorageConsent: z.boolean().default(true),
  }),
});

const answerSchema = z.object({
  questionIndex: z.number().int().min(0),
  transcript: z.string().max(10000).default(''),
  editedTranscript: z.string().max(10000).optional(),
  inputMode: z.enum(['voice', 'typed', 'hybrid']).default('hybrid'),
  durationSeconds: z.number().min(1).max(1800).default(30),
  pauseCount: z.number().int().min(0).max(100).default(0),
  measurablePauseDurationSeconds: z.number().min(0).max(900).default(0),
});

const visualMetricsPayloadSchema = z
  .object({
    enabled: z.boolean().default(false),
    framesAnalyzed: z.number().min(0).default(0),
    faceVisibilityPercent: z.number().min(0).max(100).default(0),
    inFramePercent: z.number().min(0).max(100).default(0),
    facingCameraPercent: z.number().min(0).max(100).default(0),
    headStabilityScore: z.number().min(0).max(100).default(0),
    lightingStatus: z.enum(['not_measured', 'good', 'dim', 'bright', 'variable']).default('not_measured'),
    smileFrequencyPercent: z.number().min(0).max(100).default(0),
  })
  .optional();

const statusSchema = z.object({
  status: z.enum(['active', 'paused', 'abandoned']).optional(),
  screenShareUsed: z.boolean().optional(),
  visualPresentationMetrics: visualMetricsPayloadSchema,
});

const completeSchema = z.object({
  screenShareUsed: z.boolean().optional(),
  visualPresentationMetrics: visualMetricsPayloadSchema,
});

const compareQuerySchema = z.object({
  sessionA: z.string().min(12),
  sessionB: z.string().min(12),
});

async function loadOwnedSession(id, req) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw Errors.badRequest('Invalid live interview session ID');
  }
  const session = await LiveInterviewSession.findOne({
    _id: id,
    userId: req.user._id,
    ...req.collegeFilter,
  });
  if (!session) {
    throw Errors.notFound('Live interview session not found');
  }
  return session;
}

router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { userId: req.user._id, ...req.collegeFilter };
    if (req.query.interviewType) filter.interviewType = req.query.interviewType;
    if (req.query.status) filter.status = req.query.status;

    const [sessions, total] = await Promise.all([
      LiveInterviewSession.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      LiveInterviewSession.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: sessions,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/compare', validate({ query: compareQuerySchema }), async (req, res, next) => {
  try {
    const { sessionA: idA, sessionB: idB } = req.query;
    const [sessionA, sessionB] = await Promise.all([
      loadOwnedSession(idA, req),
      loadOwnedSession(idB, req),
    ]);
    return res.json({
      success: true,
      data: compareLiveSessions({ sessionA, sessionB }),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const session = await loadOwnedSession(req.params.id, req);
    return res.json({ success: true, data: session });
  } catch (err) {
    return next(err);
  }
});

router.post('/start', validate({ body: startSchema }), async (req, res, next) => {
  try {
    const { consentRecords, ...config } = req.body;
    const result = await startLiveInterviewSession({
      collegeId: req.collegeId,
      userId: req.user._id,
      config,
      consentRecords,
    });
    return res.status(201).json({
      success: true,
      data: {
        session: result.session,
        currentQuestion: result.currentQuestion,
        ragRetrievalMode: result.ragRetrievalMode,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', validate({ body: statusSchema }), async (req, res, next) => {
  try {
    const session = await loadOwnedSession(req.params.id, req);
    if (session.status === 'completed') {
      throw Errors.badRequest('Completed sessions cannot change active status');
    }

    if (req.body.status === 'paused') {
      session.status = 'paused';
      session.pausedAt = new Date();
    } else if (req.body.status === 'active') {
      session.status = 'active';
    } else if (req.body.status === 'abandoned') {
      session.status = 'abandoned';
      session.endedAt = new Date();
    }

    if (typeof req.body.screenShareUsed === 'boolean') {
      session.screenShareUsed = req.body.screenShareUsed;
    }

    if (req.body.visualPresentationMetrics) {
      session.visualPresentationMetrics = sanitizeVisualMetrics(
        req.body.visualPresentationMetrics,
        Boolean(session.consentRecords?.visionConsent)
      );
    }

    await session.save();
    return res.json({ success: true, data: session });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/answer', validate({ body: answerSchema }), async (req, res, next) => {
  try {
    const session = await loadOwnedSession(req.params.id, req);
    if (session.status === 'completed' || session.status === 'abandoned') {
      throw Errors.badRequest('This live interview session has already ended');
    }
    if (session.status === 'paused') {
      throw Errors.badRequest('Resume the paused interview before submitting an answer');
    }

    const answerText = String(req.body.editedTranscript || req.body.transcript || '').trim();
    if (answerText.length < 3) {
      throw Errors.badRequest('Please provide at least a short spoken or typed answer before submitting');
    }

    const result = await submitLiveInterviewAnswer({
      session,
      userId: req.user._id,
      collegeId: req.collegeId,
      questionIndex: req.body.questionIndex,
      transcript: req.body.transcript,
      editedTranscript: req.body.editedTranscript,
      inputMode: req.body.inputMode,
      durationSeconds: req.body.durationSeconds,
      pauseCount: req.body.pauseCount,
      measurablePauseDurationSeconds: req.body.measurablePauseDurationSeconds,
    });

    return res.json({ success: true, data: { ...result, session } });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/complete', validate({ body: completeSchema }), async (req, res, next) => {
  try {
    const session = await loadOwnedSession(req.params.id, req);
    const updated = await completeLiveInterviewSession({
      session,
      visualPresentationMetrics: req.body.visualPresentationMetrics,
      screenShareUsed: req.body.screenShareUsed,
    });
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/tasks/sync', async (req, res, next) => {
  try {
    const session = await loadOwnedSession(req.params.id, req);
    if (session.status !== 'completed') {
      throw Errors.badRequest('Complete the interview session before adding report tasks to your planner');
    }
    const result = await syncLiveReportTasks({
      collegeId: req.collegeId,
      userId: req.user._id,
      session,
    });
    return res.status(201).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/transcribe', audioUpload.single('audio'), async (req, res, next) => {
  try {
    const session = await loadOwnedSession(req.params.id, req);
    if (!session.consentRecords?.micConsent && !session.consentRecords?.recordingConsent) {
      throw Errors.forbidden('Microphone or recording consent is required before audio transcription');
    }
    if (!req.file?.buffer) {
      throw Errors.badRequest('Audio clip file is required');
    }
    const result = await transcribeAudioBuffer({
      audioBuffer: req.file.buffer,
      mimeType: req.file.mimetype,
      userId: req.user._id,
      collegeId: req.collegeId,
    });
    return res.json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const session = await loadOwnedSession(req.params.id, req);
    await session.deleteOne();
    return res.json({
      success: true,
      data: { deletedId: req.params.id, message: 'Live interview session data permanently deleted.' },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
