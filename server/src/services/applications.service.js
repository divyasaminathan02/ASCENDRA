import { buildCsv } from '../utils/csv.js';

export const KANBAN_STAGES = [
  'applied',
  'assessment',
  'technical',
  'hr',
  'selected',
  'rejected',
];

const LEGACY_STAGE_MAP = {
  saved: 'applied',
  applied: 'applied',
  shortlisted: 'assessment',
  assessment: 'assessment',
  interviewing: 'technical',
  technical: 'technical',
  hr: 'hr',
  offered: 'selected',
  selected: 'selected',
  rejected: 'rejected',
  withdrawn: 'rejected',
};

export function normalizeApplicationStage(status) {
  return LEGACY_STAGE_MAP[status] || 'applied';
}

export function computeApplicationFunnel(applications = []) {
  const counts = {
    applied: 0,
    assessment: 0,
    technical: 0,
    hr: 0,
    selected: 0,
    rejected: 0,
  };

  for (const app of applications) {
    const stage = normalizeApplicationStage(app.status);
    counts[stage] = (counts[stage] || 0) + 1;
  }

  const total = applications.length;
  const interviews = counts.technical + counts.hr;
  const offers = counts.selected;
  const rejections = counts.rejected;
  const conversionRate = total > 0 ? Math.round((offers / total) * 100) : 0;

  return {
    total,
    interviews,
    offers,
    rejections,
    conversionRate,
    stages: KANBAN_STAGES.map((stage) => ({
      stage,
      count: counts[stage] || 0,
    })),
    counts,
  };
}

export function serializeApplicationsToCsv(applications = []) {
  const headers = [
    'Company',
    'Role',
    'Stage',
    'Current Round',
    'Package (LPA)',
    'Applied Date',
    'Next Round Date',
    'Notes',
    'Source',
  ];

  const rows = applications.map((app) => [
    app.companyName || app.driveId?.companyId?.name || app.companyId?.name || 'N/A',
    app.role || app.driveId?.role || 'N/A',
    normalizeApplicationStage(app.status),
    app.currentRound || '',
    app.packageLpa || app.driveId?.packageLpa || '',
    app.appliedAt ? new Date(app.appliedAt).toISOString().slice(0, 10) : '',
    app.nextRoundDate ? new Date(app.nextRoundDate).toISOString().slice(0, 10) : '',
    app.notes || '',
    app.isSample ? 'SAMPLE' : app.source || 'Student Tracker',
  ]);

  return buildCsv(headers, rows);
}
