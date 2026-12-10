import express from 'express';
import { z } from 'zod';
import { requireAuth, scopeCollege } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  Company,
  Notification,
  Question,
  SkillAssessment,
  StudyPlan,
  Task,
  User,
} from '../models/index.js';
import { Errors } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { computeDsaSummary, computeStudyPlanProgress } from '../services/planner.service.js';

const router = express.Router();
router.use(requireAuth, scopeCollege);

const createPlanSchema = z.object({
  title: z.string().trim().min(2).max(160),
  companyId: z.string().trim().optional(),
  companyName: z.string().trim().max(140).optional().default(''),
  targetRole: z.string().trim().max(120).default('Software Engineer'),
  interviewDate: z.string().optional(),
  weeklyHours: z.coerce.number().int().min(1).max(80).default(12),
  focusAreas: z.array(z.string().trim()).optional().default([]),
  autoSeedTasks: z.boolean().optional().default(true),
});

const createTaskSchema = z.object({
  studyPlanId: z.string().trim().optional(),
  title: z.string().trim().min(2).max(180),
  category: z.enum(['dsa', 'resume', 'mock', 'core_cs', 'english', 'application']).default('dsa'),
  dsaTopic: z.string().trim().optional().default(''),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  dueDate: z.string().optional(),
  reminderAt: z.string().optional(),
  estimatedMinutes: z.coerce.number().int().min(5).max(480).default(30),
});

const updateTaskSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  dueDate: z.string().nullable().optional(),
  title: z.string().trim().min(2).max(180).optional(),
});

const updateDsaSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'done']),
});

async function deliverDueReminders(user) {
  const now = new Date();
  const dueTasks = await Task.find({
    collegeId: user.collegeId?._id || user.collegeId,
    userId: user._id,
    status: { $ne: 'done' },
    reminderSent: { $ne: true },
    reminderAt: { $lte: now },
  }).limit(5);

  for (const t of dueTasks) {
    await Notification.create({
      collegeId: t.collegeId,
      userId: user._id,
      title: `Study reminder: ${t.title}`,
      message: `Scheduled study task is due${t.dueDate ? ` by ${t.dueDate.toDateString()}` : ''}.`,
      type: 'reminder',
      link: '/study-plan',
    });
    t.reminderSent = true;
    await t.save();
  }
}

router.get('/plans', async (req, res, next) => {
  try {
    await deliverDueReminders(req.user);

    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const { status, priority, studyPlanId, search } = req.query;

    const taskFilter = { ...req.collegeFilter, userId: req.user._id };
    if (status && status !== 'all') taskFilter.status = status;
    if (priority && priority !== 'all') taskFilter.priority = priority;
    if (studyPlanId && studyPlanId !== 'all') taskFilter.studyPlanId = studyPlanId;
    if (search) taskFilter.title = { $regex: escapeRegex(search), $options: 'i' };

    const [plans, tasks, totalTasks, allTasks] = await Promise.all([
      StudyPlan.find({ ...req.collegeFilter, userId: req.user._id })
        .populate('companyId', 'name tier isSample')
        .sort({ interviewDate: 1, createdAt: -1 })
        .lean(),
      Task.find(taskFilter)
        .sort({ status: 1, dueDate: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Task.countDocuments(taskFilter),
      Task.find({ ...req.collegeFilter, userId: req.user._id }).lean(),
    ]);

    const enrichedPlans = plans.map((plan) => {
      const planTasks = allTasks.filter(
        (t) => t.studyPlanId && t.studyPlanId.toString() === plan._id.toString()
      );
      return {
        ...plan,
        id: plan._id.toString(),
        tasksCount: planTasks.length,
        progressPercent: planTasks.length
          ? computeStudyPlanProgress(planTasks)
          : plan.progressPercent || 0,
      };
    });

    const calendarEvents = [
      ...plans
        .filter((p) => p.interviewDate)
        .map((p) => ({
          id: `plan-${p._id}`,
          date: p.interviewDate,
          title: `${p.companyName || p.title} Interview`,
          kind: 'interview',
          priority: 'high',
        })),
      ...allTasks
        .filter((t) => t.dueDate)
        .map((t) => ({
          id: `task-${t._id}`,
          date: t.dueDate,
          title: t.title,
          kind: 'task',
          status: t.status,
          priority: t.priority,
        })),
    ].sort((a, b) => new Date(a.date) - new Date(b.date));

    res.json({
      success: true,
      data: {
        plans: enrichedPlans,
        tasks: tasks.map((t) => ({ ...t, id: t._id.toString() })),
        pagination: buildPaginationMeta({ page, limit, total: totalTasks }),
        calendarEvents,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/plans', validate({ body: createPlanSchema }), async (req, res, next) => {
  try {
    let companyName = req.body.companyName;
    if (req.body.companyId && !companyName) {
      const c = await Company.findOne({
        _id: req.body.companyId,
        $or: [{ ...req.collegeFilter }, { isGlobalCatalog: true }],
      }).select('name');
      companyName = c?.name || '';
    }

    const interviewDate = req.body.interviewDate ? new Date(req.body.interviewDate) : undefined;

    const plan = await StudyPlan.create({
      collegeId: req.collegeId,
      userId: req.user._id,
      companyId: req.body.companyId || undefined,
      companyName,
      title: req.body.title,
      targetRole: req.body.targetRole,
      interviewDate,
      targetDate: interviewDate,
      weeklyHours: req.body.weeklyHours,
      focusAreas: req.body.focusAreas,
    });

    if (req.body.autoSeedTasks) {
      const baseDue = interviewDate ? interviewDate.getTime() : Date.now() + 7 * 86400000;
      await Task.create([
        {
          collegeId: req.collegeId,
          userId: req.user._id,
          studyPlanId: plan._id,
          title: `Review ${companyName || req.body.targetRole} past round questions`,
          category: 'dsa',
          priority: 'high',
          dueDate: new Date(baseDue - 3 * 86400000),
          estimatedMinutes: 60,
        },
        {
          collegeId: req.collegeId,
          userId: req.user._id,
          studyPlanId: plan._id,
          title: `Tailor resume bullets for ${req.body.targetRole}`,
          category: 'resume',
          priority: 'medium',
          dueDate: new Date(baseDue - 2 * 86400000),
          estimatedMinutes: 45,
        },
      ]);
    }

    if (interviewDate) {
      await Notification.create({
        collegeId: req.collegeId,
        userId: req.user._id,
        title: `Study plan active: ${plan.title}`,
        message: `Target interview on ${interviewDate.toDateString()}. Stay steady!`,
        type: 'deadline',
        link: '/study-plan',
      });
    }

    res.status(201).json({ success: true, data: { ...plan.toObject(), id: plan._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.delete('/plans/:id', async (req, res, next) => {
  try {
    const plan = await StudyPlan.findOneAndDelete({
      _id: req.params.id,
      ...req.collegeFilter,
      userId: req.user._id,
    });
    if (!plan) throw Errors.notFound('Study plan not found.');
    await Task.deleteMany({ studyPlanId: plan._id, userId: req.user._id });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

router.post('/tasks', validate({ body: createTaskSchema }), async (req, res, next) => {
  try {
    const task = await Task.create({
      collegeId: req.collegeId,
      userId: req.user._id,
      studyPlanId: req.body.studyPlanId || undefined,
      title: req.body.title,
      category: req.body.category,
      dsaTopic: req.body.dsaTopic,
      priority: req.body.priority,
      dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
      reminderAt: req.body.reminderAt ? new Date(req.body.reminderAt) : undefined,
      estimatedMinutes: req.body.estimatedMinutes,
    });

    if (task.reminderAt) {
      await Notification.create({
        collegeId: req.collegeId,
        userId: req.user._id,
        title: `Reminder scheduled: ${task.title}`,
        message: `We’ll keep this task on your radar for ${task.reminderAt.toDateString()}.`,
        type: 'reminder',
        link: '/study-plan',
      });
    }

    res.status(201).json({ success: true, data: { ...task.toObject(), id: task._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.patch('/tasks/:id', validate({ body: updateTaskSchema }), async (req, res, next) => {
  try {
    const updates = { ...req.body, lastUpdated: new Date() };
    if (updates.status === 'done') {
      updates.completedAt = new Date();
    } else if (updates.status) {
      updates.completedAt = null;
    }
    if (updates.dueDate !== undefined) {
      updates.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
    }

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

router.delete('/tasks/:id', async (req, res, next) => {
  try {
    const deleted = await Task.findOneAndDelete({
      _id: req.params.id,
      ...req.collegeFilter,
      userId: req.user._id,
    });
    if (!deleted) throw Errors.notFound('Task not found.');
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

router.get('/dsa', async (req, res, next) => {
  try {
    const [questions, user, assessments] = await Promise.all([
      Question.find({ ...req.collegeFilter, dsaTopic: { $ne: '' } })
        .populate('companyId', 'name')
        .sort({ difficulty: 1, reportedCount: -1 })
        .lean(),
      User.findById(req.user._id).select('dsaProgress').lean(),
      SkillAssessment.find({ ...req.collegeFilter, userId: req.user._id }).lean(),
    ]);

    const summary = computeDsaSummary({
      questions,
      userProgress: user?.dsaProgress || [],
      assessments,
    });

    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

router.patch('/dsa/:questionId', validate({ body: updateDsaSchema }), async (req, res, next) => {
  try {
    const question = await Question.findOne({
      _id: req.params.questionId,
      ...req.collegeFilter,
    }).lean();
    if (!question) throw Errors.notFound('Question not found.');

    const user = await User.findById(req.user._id);
    const existing = (user.dsaProgress || []).find(
      (p) => p.questionId.toString() === question._id.toString()
    );
    if (existing) {
      existing.status = req.body.status;
      existing.updatedAt = new Date();
    } else {
      user.dsaProgress.push({
        questionId: question._id,
        topic: question.dsaTopic || 'arrays',
        status: req.body.status,
        updatedAt: new Date(),
      });
    }

    const totalDsa = await Question.countDocuments({ ...req.collegeFilter, dsaTopic: { $ne: '' } });
    const doneDsa = user.dsaProgress.filter((p) => p.status === 'done').length;
    if (totalDsa > 0) {
      const dsaBoost = Math.round((doneDsa / totalDsa) * 40);
      user.readinessScore = Math.min(100, Math.max(user.readinessScore || 35, 45 + dsaBoost));
    }
    await user.save();

    res.json({
      success: true,
      data: {
        questionId: question._id.toString(),
        status: req.body.status,
        readinessScore: user.readinessScore,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
