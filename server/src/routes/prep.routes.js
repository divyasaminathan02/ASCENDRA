import express from 'express';
import { z } from 'zod';
import { requireAuth, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { extractPdfText, resumeUpload } from '../middleware/upload.js';
import {
  Application,
  Company,
  InterviewExperience,
  MockInterview,
  Notification,
  PlacementDrive,
  Question,
  ResumeReport,
  SkillAssessment,
  StudyPlan,
  Task,
  User,
} from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { computeApplicationFunnel } from '../services/applications.service.js';
import {
  computeDsaSummary,
  matchRecommendedCompanies,
} from '../services/planner.service.js';

const router = express.Router();
router.use(requireAuth, scopeCollege);

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(180),
  category: z.enum(['dsa', 'resume', 'mock', 'core_cs', 'english', 'application']).default('dsa'),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  estimatedMinutes: z.coerce.number().int().min(5).max(480).default(30),
});

const updateTaskSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
});

const createMockSchema = z.object({
  targetRole: z.string().trim().min(2).max(120),
  companyName: z.string().trim().max(120).default('General Practice'),
  type: z.enum(['technical', 'hr', 'system_design', 'behavioral']).default('technical'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
});

router.get('/dashboard', async (req, res, next) => {
  try {
    if (req.user.role === 'incoming_student' && !req.collegeId) {
      const [shortlistedColleges, topCompanies, recentExperiences, recentNotifications] =
        await Promise.all([
          req.user.interestedCollegeIds?.length
            ? Promise.resolve(req.user.interestedCollegeIds)
            : [],
          Company.find({ isGlobalCatalog: true }).sort({ name: 1 }).limit(6).lean(),
          InterviewExperience.find({ verificationStatus: 'approved' })
            .populate('authorId', 'name role department graduationYear currentCompany')
            .sort({ isVerifiedPost: -1, createdAt: -1 })
            .limit(4)
            .lean(),
          Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(5).lean(),
        ]);

      return res.json({
        success: true,
        data: {
          userCategory: 'incoming_student',
          shortlistedColleges,
          recommendedCompanies: topCompanies,
          recentExperiences,
          recentNotifications,
          readinessScore: 0,
          openDrivesCount: 0,
          applicationsCount: 0,
          completedTasksCount: 0,
          totalTasksCount: 0,
          progressRings: { readiness: 0, dsaMastery: 0, taskCompletion: 0, resumeScore: 0 },
          applicationFunnel: { total: 0, stages: [] },
          upcomingInterviews: [],
          tasksDue: [],
          tasks: [],
          skillBreakdown: [],
          mockInterviews: [],
          hasSampleData: false,
        },
      });
    }

    const [
      openDrivesCount,
      myApplications,
      tasks,
      studyPlans,
      latestResume,
      recentExperiences,
      assessments,
      mockInterviews,
      companies,
      dsaQuestions,
      recentNotifications,
      userDoc,
    ] = await Promise.all([
      PlacementDrive.countDocuments({ ...req.collegeFilter, status: { $in: ['open', 'upcoming'] } }),
      Application.find({ ...req.collegeFilter, studentId: req.user._id })
        .populate('companyId', 'name')
        .populate({ path: 'driveId', populate: { path: 'companyId', select: 'name' } })
        .lean(),
      Task.find({ ...req.collegeFilter, userId: req.user._id })
        .sort({ status: 1, dueDate: 1, createdAt: -1 })
        .lean(),
      StudyPlan.find({ ...req.collegeFilter, userId: req.user._id, status: 'active' })
        .sort({ interviewDate: 1 })
        .lean(),
      ResumeReport.findOne({ ...req.collegeFilter, userId: req.user._id })
        .sort({ createdAt: -1 })
        .lean(),
      InterviewExperience.find({ ...req.collegeFilter, verificationStatus: 'approved' })
        .populate('authorId', 'name role')
        .sort({ createdAt: -1 })
        .limit(4)
        .lean(),
      SkillAssessment.find({ ...req.collegeFilter, userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      MockInterview.find({ ...req.collegeFilter, userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Company.find({ $or: [{ ...req.collegeFilter }, { isGlobalCatalog: true }] })
        .sort({ isSample: 1, name: 1 })
        .limit(80)
        .lean(),
      Question.find({ ...req.collegeFilter, dsaTopic: { $ne: '' } }).lean(),
      Notification.find({ ...req.collegeFilter, userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      User.findById(req.user._id).select('dsaProgress skills readinessScore').lean(),
    ]);

    const completedTasks = tasks.filter((t) => t.status === 'done').length;
    const taskCompletionPercent = tasks.length
      ? Math.round((completedTasks / tasks.length) * 100)
      : 0;

    const dsaSummary = computeDsaSummary({
      questions: dsaQuestions,
      userProgress: userDoc?.dsaProgress || [],
      assessments,
    });

    const applicationFunnel = computeApplicationFunnel(myApplications);
    const recommendedCompanies = matchRecommendedCompanies({
      companies,
      userSkills: userDoc?.skills || req.user.skills || [],
    }).slice(0, 4);

    const upcomingInterviews = [
      ...myApplications
        .filter((a) => a.nextRoundDate)
        .map((a) => ({
          id: `app-${a._id}`,
          company: a.companyName || a.driveId?.companyId?.name || a.companyId?.name || 'Company',
          role: a.role || a.driveId?.role || 'Role',
          round: a.currentRound || a.status,
          date: a.nextRoundDate,
          isSample: Boolean(a.isSample),
        })),
      ...studyPlans
        .filter((p) => p.interviewDate)
        .map((p) => ({
          id: `plan-${p._id}`,
          company: p.companyName || p.title,
          role: p.targetRole,
          round: 'Target Interview',
          date: p.interviewDate,
          isSample: Boolean(p.isSample),
        })),
    ]
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 5);

    const tasksDue = tasks.filter((t) => t.status !== 'done').slice(0, 6);

    res.json({
      success: true,
      data: {
        readinessScore: req.user.readinessScore ?? 0,
        openDrivesCount,
        applicationsCount: myApplications.length,
        completedTasksCount: completedTasks,
        totalTasksCount: tasks.length,
        latestResumeScore: latestResume?.overallScore ?? null,
        progressRings: {
          readiness: req.user.readinessScore ?? 0,
          dsaMastery: dsaSummary.overallMasteryPercent,
          taskCompletion: taskCompletionPercent,
          resumeScore: latestResume?.overallScore ?? 0,
        },
        applicationFunnel,
        upcomingInterviews,
        tasksDue,
        tasks: tasks.slice(0, 8),
        recommendedCompanies,
        recentNotifications,
        recentExperiences,
        skillBreakdown: assessments.map((a) => ({
          topic: a.topic,
          score: Math.round((a.score / (a.maxScore || 100)) * 100),
          isSample: Boolean(a.isSample),
        })),
        mockInterviews,
        hasSampleData: Boolean(
          req.user.isSample ||
            tasks.some((t) => t.isSample) ||
            companies.some((c) => c.isSample)
        ),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Legacy study-plans / tasks aliases preserved cleanly
router.get('/study-plans', async (req, res, next) => {
  try {
    const [plans, tasks] = await Promise.all([
      StudyPlan.find({ ...req.collegeFilter, userId: req.user._id }).sort({ createdAt: -1 }).lean(),
      Task.find({ ...req.collegeFilter, userId: req.user._id }).sort({ createdAt: -1 }).lean(),
    ]);
    res.json({ success: true, data: { plans, tasks } });
  } catch (err) {
    next(err);
  }
});

router.post('/tasks', validate({ body: createTaskSchema }), async (req, res, next) => {
  try {
    const task = await Task.create({
      collegeId: req.collegeId,
      userId: req.user._id,
      ...req.body,
    });
    res.status(201).json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
});

router.patch('/tasks/:id', validate({ body: updateTaskSchema }), async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (updates.status === 'done') updates.completedAt = new Date();
    else if (updates.status) updates.completedAt = null;

    const updated = await Task.findOneAndUpdate(
      { _id: req.params.id, ...req.collegeFilter, userId: req.user._id },
      { $set: updates },
      { new: true }
    );
    if (!updated) throw Errors.notFound('Task not found.');
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

// Resume analysis with Multer + pdf-parse
router.get('/resumes', async (req, res, next) => {
  try {
    const reports = await ResumeReport.find({ ...req.collegeFilter, userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: reports });
  } catch (err) {
    next(err);
  }
});

router.post('/resumes/analyze', resumeUpload.single('resume'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw Errors.badRequest('Please upload a PDF resume file.');
    }

    const text = await extractPdfText(req.file.buffer);
    const lower = text.toLowerCase();
    const targetRole = (req.body?.targetRole || req.user.targetRoles?.[0] || 'Software Engineer').trim();

    const keywords = ['react', 'node', 'javascript', 'typescript', 'python', 'sql', 'git', 'api', 'docker'];
    const foundKeywords = keywords.filter((kw) => lower.includes(kw));
    const missingKeywords = keywords.filter((kw) => !lower.includes(kw)).slice(0, 5);

    const hasNumbers = /\d+%|\d+\+/.test(text);
    const wordCount = text ? text.split(/\s+/).length : 0;

    const impact = hasNumbers ? 82 : 62;
    const skills = Math.min(95, 45 + foundKeywords.length * 8);
    const formatting = wordCount >= 180 && wordCount <= 900 ? 86 : 68;
    const clarity = text.length > 300 ? 80 : 58;
    const overallScore = Math.round((impact + skills + formatting + clarity) / 4);
    const atsScore = Math.min(96, Math.round((skills + formatting) / 2));

    const strengths = [];
    if (foundKeywords.length >= 3) {
      strengths.push(`Strong technical keyword coverage (${foundKeywords.slice(0, 4).join(', ')}).`);
    }
    if (hasNumbers) {
      strengths.push('Uses measurable metrics to highlight project impact.');
    }
    if (strengths.length === 0) {
      strengths.push('Clean PDF structure parsed successfully.');
    }

    const improvements = [];
    if (!hasNumbers) {
      improvements.push('Add quantified outcomes (e.g., latency reduced by 30%, 500+ users).');
    }
    if (missingKeywords.length > 0) {
      improvements.push(`Consider weaving in relevant skills if you have them: ${missingKeywords.join(', ')}.`);
    }
    if (wordCount < 180) {
      improvements.push('Expand project bullet points with architecture and results.');
    }

    const report = await ResumeReport.create({
      collegeId: req.collegeId,
      userId: req.user._id,
      fileName: req.file.originalname,
      fileSizeBytes: req.file.size,
      extractedTextSnippet: text.slice(0, 1200),
      targetRole,
      overallScore,
      atsScore,
      sectionsScore: { impact, skills, formatting, clarity },
      strengths,
      improvements,
      missingKeywords,
      isSample: false,
    });

    await User.updateOne(
      { _id: req.user._id },
      { $max: { readinessScore: Math.min(100, Math.round(overallScore * 0.85)) } }
    );

    res.status(201).json({ success: true, data: report });
  } catch (err) {
    next(err);
  }
});

// Mock interviews
router.get('/interviews', async (req, res, next) => {
  try {
    const interviews = await MockInterview.find({ ...req.collegeFilter, userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: interviews });
  } catch (err) {
    next(err);
  }
});

router.post('/interviews', validate({ body: createMockSchema }), async (req, res, next) => {
  try {
    const mock = await MockInterview.create({
      collegeId: req.collegeId,
      userId: req.user._id,
      ...req.body,
      status: 'scheduled',
    });
    res.status(201).json({ success: true, data: mock });
  } catch (err) {
    next(err);
  }
});

export default router;
