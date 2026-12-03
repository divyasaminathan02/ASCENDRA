import { z } from 'zod';
import { ResumeReport, User } from '../../models/index.js';
import { extractPdfText } from '../../middleware/upload.js';
import { generateStructuredJson } from './geminiClient.js';
import { PROMPT_TEMPLATES } from './promptTemplates.js';
import { extractSkillsHybrid, normalizeSkillList } from './skillTaxonomy.service.js';

const ROLE_EXPECTED_SKILLS = {
  'software engineer': ['JavaScript', 'TypeScript', 'Node.js', 'React', 'SQL', 'DSA', 'OOP', 'DBMS'],
  'full-stack developer': ['React', 'Node.js', 'Express', 'MongoDB', 'SQL', 'REST APIs', 'TypeScript'],
  'frontend developer': ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Tailwind CSS'],
  'backend engineer': ['Node.js', 'Express', 'SQL', 'PostgreSQL', 'MongoDB', 'REST APIs', 'DBMS'],
  'data analyst': ['Python', 'SQL', 'Pandas', 'NumPy', 'Power BI', 'Statistics'],
  'ml engineer': ['Python', 'Machine Learning', 'Deep Learning', 'NLP', 'LLMs', 'RAG'],
};

function getExpectedSkillsForRole(targetRole, _jobDescription = '', jdSkills = []) {
  if (jdSkills.length >= 3) return jdSkills;
  const key = String(targetRole || '').trim().toLowerCase();
  for (const [roleKey, skills] of Object.entries(ROLE_EXPECTED_SKILLS)) {
    if (key.includes(roleKey) || roleKey.includes(key)) {
      return Array.from(new Set([...skills, ...jdSkills]));
    }
  }
  return Array.from(
    new Set(['JavaScript', 'Python', 'SQL', 'React', 'Node.js', 'OOP', 'DBMS', ...jdSkills])
  );
}

export function computeTransparentAtsScore({ text, detectedCanonicalSkills, expectedSkills }) {
  const lower = String(text || '').toLowerCase();
  const detectedLower = new Set(detectedCanonicalSkills.map((s) => s.toLowerCase()));

  const matchedExpected = expectedSkills.filter((s) => detectedLower.has(s.toLowerCase()));
  const keywordMatch =
    expectedSkills.length > 0
      ? Math.round((matchedExpected.length / expectedSkills.length) * 100)
      : 60;

  // Impact metrics: counts quantified results (%, +, x, numbers with units)
  const metricMatches = text.match(/\b\d+(?:\.\d+)?%|\b\d+\+|\b\d+x\b/gi) || [];
  const impactMetrics = Math.min(100, 35 + metricMatches.length * 15);

  // Section completeness
  const standardSections = [
    { name: 'Education', regex: /\beducation\b|\bb\.tech\b|\bb\.e\b|\bcgpa\b/i },
    { name: 'Skills', regex: /\bskills\b|\btechnologies\b|\btech stack\b/i },
    { name: 'Projects', regex: /\bprojects?\b/i },
    { name: 'Experience / Internships', regex: /\bexperience\b|\binternship\b|\bintern\b/i },
  ];
  const foundSections = standardSections.filter((sec) => sec.regex.test(lower));
  const missingSections = standardSections
    .filter((sec) => !sec.regex.test(lower))
    .map((sec) => sec.name);
  const sectionCompleteness = Math.round((foundSections.length / standardSections.length) * 100);

  // Readability (word count 200-850, clear line structure)
  const words = text.split(/\s+/).filter(Boolean).length;
  const readability = words >= 200 && words <= 900 ? 88 : words >= 100 ? 68 : 45;

  // Transparent weighted formula
  const atsScore = Math.round(
    keywordMatch * 0.35 + impactMetrics * 0.25 + sectionCompleteness * 0.2 + readability * 0.2
  );

  const formattingChecks = [
    {
      check: 'Word count balance (200–900 words)',
      passed: words >= 200 && words <= 900,
      note: `Detected approximately ${words} words.`,
    },
    {
      check: 'Standard section headings present',
      passed: missingSections.length <= 1,
      note:
        missingSections.length === 0
          ? 'Education, Skills, Projects, and Experience detected.'
          : `Missing or unclear: ${missingSections.join(', ')}.`,
    },
    {
      check: 'Quantified impact metrics used',
      passed: metricMatches.length >= 2,
      note: `Found ${metricMatches.length} quantified metric indicator(s).`,
    },
  ];

  return {
    atsScore,
    overallScore: Math.round((atsScore + keywordMatch) / 2),
    atsFormulaBreakdown: {
      keywordMatch,
      impactMetrics,
      sectionCompleteness,
      readability,
    },
    sectionsScore: {
      impact: impactMetrics,
      skills: keywordMatch,
      formatting: sectionCompleteness,
      clarity: readability,
    },
    missingSections,
    formattingChecks,
    matchedExpected,
  };
}

const resumeGeminiSchema = z.object({
  overviewSummary: z.string().min(1),
  extractedEntities: z.object({
    technicalSkills: z.array(z.string()).default([]),
    programmingLanguages: z.array(z.string()).default([]),
    frameworks: z.array(z.string()).default([]),
    databases: z.array(z.string()).default([]),
    tools: z.array(z.string()).default([]),
    projects: z.array(z.string()).default([]),
    education: z.array(z.string()).default([]),
    certifications: z.array(z.string()).default([]),
    internships: z.array(z.string()).default([]),
    experience: z.array(z.string()).default([]),
    achievements: z.array(z.string()).default([]),
  }),
  projectRelevanceNotes: z.array(z.string()).default([]),
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  missingKeywords: z.array(z.string()).default([]),
  bulletImprovements: z
    .array(
      z.object({
        original: z.string(),
        improved: z.string(),
        actionVerb: z.string().default('Built'),
        reason: z.string().default('Clearer action-first phrasing'),
      })
    )
    .default([]),
  weakDescriptions: z.array(z.string()).default([]),
  missingSections: z.array(z.string()).default([]),
});

function buildFallbackResumeAnalysis({
  text,
  targetRole,
  detectedSkills,
  expectedSkills,
  scoring,
}) {
  const detectedCanonical = detectedSkills.map((s) => s.canonical);
  const detectedLower = new Set(detectedCanonical.map((s) => s.toLowerCase()));
  const missingKeywords = expectedSkills.filter((s) => !detectedLower.has(s.toLowerCase()));

  const byCat = (cat) =>
    detectedSkills.filter((s) => s.category === cat).map((s) => s.canonical);

  const lines = text
    .split(/[.•\n]/)
    .map((l) => l.trim())
    .filter((l) => l.length > 25 && l.length < 180);

  const weakPhrases = lines.filter((l) =>
    /\b(worked on|helped with|responsible for|did some|made a)\b/i.test(l)
  );

  const bulletImprovements = weakPhrases.slice(0, 3).map((orig) => ({
    original: orig,
    improved: orig
      .replace(/\bworked on\b/i, 'Engineered')
      .replace(/\bhelped with\b/i, 'Collaborated to deliver')
      .replace(/\bresponsible for\b/i, 'Owned and implemented')
      .replace(/\bmade a\b/i, 'Built a'),
    actionVerb: 'Engineered',
    reason: 'Replaces passive phrasing with a clear action verb using only existing resume facts.',
  }));

  return {
    overviewSummary: `Parsed ${detectedCanonical.length} verified skill(s) for ${targetRole}. Your transparent ATS-style match score is ${scoring.atsScore}/100 (this is a rubric estimate, not an external commercial ATS result).`,
    extractedEntities: {
      technicalSkills: detectedCanonical,
      programmingLanguages: byCat('Programming'),
      frameworks: [...byCat('Frontend'), ...byCat('Backend')],
      databases: byCat('Databases'),
      tools: [...byCat('AI/ML'), ...byCat('Data')],
      projects: lines.filter((l) => /project|app|platform|system/i.test(l)).slice(0, 4),
      education: lines.filter((l) => /b\.tech|bachelor|university|college|cgpa/i.test(l)).slice(0, 2),
      certifications: lines.filter((l) => /certif|coursera|aws|nptel/i.test(l)).slice(0, 3),
      internships: lines.filter((l) => /intern/i.test(l)).slice(0, 3),
      experience: lines.filter((l) => /experience|developer|engineer/i.test(l)).slice(0, 3),
      achievements: lines.filter((l) => /hackathon|award|rank|winner/i.test(l)).slice(0, 3),
    },
    projectRelevanceNotes: [
      `Highlight how your existing projects apply ${
        detectedCanonical.slice(0, 3).join(', ') || 'core engineering skills'
      } to ${targetRole} workflows.`,
    ],
    strengths: [
      detectedCanonical.length
        ? `Demonstrates verifiable keywords: ${detectedCanonical.slice(0, 6).join(', ')}.`
        : 'Clean PDF text successfully parsed.',
      ...(scoring.atsFormulaBreakdown.impactMetrics >= 65
        ? ['Includes quantified metrics that make project outcomes concrete.']
        : []),
    ],
    improvements: [
      ...(missingKeywords.length
        ? [`If you have experience with them, consider adding: ${missingKeywords.slice(0, 5).join(', ')}.`]
        : []),
      ...(scoring.atsFormulaBreakdown.impactMetrics < 65
        ? ['Add factual metrics (response time, accuracy, or user count) to project bullets where true.']
        : []),
      ...(scoring.missingSections.length
        ? [`Add dedicated section heading(s) for: ${scoring.missingSections.join(', ')}.`]
        : []),
    ],
    missingKeywords,
    bulletImprovements,
    weakDescriptions: weakPhrases.slice(0, 4),
    missingSections: scoring.missingSections,
  };
}

export async function analyzeResumeUpload({
  file,
  targetRole = 'Software Engineer',
  jobDescription = '',
  userId,
  collegeId,
}) {
  const text = await extractPdfText(file.buffer);
  const { skills: detectedSkills } = await extractSkillsHybrid({
    text,
    userId,
    collegeId,
    allowGemini: true,
  });

  const jdSkills = jobDescription
    ? (await extractSkillsHybrid({ text: jobDescription, userId, collegeId, allowGemini: false })).skills.map(
        (s) => s.canonical
      )
    : [];

  const detectedCanonical = detectedSkills.map((s) => s.canonical);
  const expectedSkills = getExpectedSkillsForRole(targetRole, jobDescription, jdSkills);

  const scoring = computeTransparentAtsScore({
    text,
    detectedCanonicalSkills: detectedCanonical,
    expectedSkills,
  });

  const aiResult = await generateStructuredJson({
    serviceName: 'resume_intelligence',
    systemPrompt: PROMPT_TEMPLATES.resumeAnalysis.system,
    userPrompt: PROMPT_TEMPLATES.resumeAnalysis.user({
      resumeText: text,
      targetRole,
      jobDescription,
      detectedSkills: detectedCanonical,
    }),
    schema: resumeGeminiSchema,
    userId,
    collegeId,
    fallbackFn: () =>
      buildFallbackResumeAnalysis({
        text,
        targetRole,
        detectedSkills,
        expectedSkills,
        scoring,
      }),
  });

  const payload = aiResult.data;

  const report = await ResumeReport.create({
    collegeId,
    userId,
    fileName: file.originalname,
    fileSizeBytes: file.size,
    extractedTextSnippet: text.slice(0, 5000),
    targetRole,
    jobDescriptionSnippet: jobDescription.slice(0, 1500),
    overallScore: scoring.overallScore,
    atsScore: scoring.atsScore,
    atsFormulaBreakdown: scoring.atsFormulaBreakdown,
    sectionsScore: scoring.sectionsScore,
    overviewSummary: payload.overviewSummary,
    detectedSkills,
    extractedEntities: payload.extractedEntities,
    projectRelevanceNotes: payload.projectRelevanceNotes,
    strengths: payload.strengths,
    improvements: payload.improvements,
    missingKeywords: payload.missingKeywords.length
      ? payload.missingKeywords
      : expectedSkills.filter((s) => !detectedCanonical.includes(s)),
    bulletImprovements: payload.bulletImprovements,
    weakDescriptions: payload.weakDescriptions,
    missingSections: Array.from(
      new Set([...(payload.missingSections || []), ...scoring.missingSections])
    ),
    formattingChecks: scoring.formattingChecks,
    aiMode: aiResult.aiMode,
    source: 'AI Resume Analyzer',
    isSample: false,
  });

  // Update user's claimed skills conservatively with verified canonicals
  const user = await User.findById(userId).select('skills readinessScore');
  if (user) {
    const mergedSkills = normalizeSkillList([...(user.skills || []), ...detectedCanonical]);
    user.skills = mergedSkills;
    user.readinessScore = Math.max(user.readinessScore || 0, Math.round(scoring.overallScore * 0.75));
    await user.save();
  }

  return report;
}

export function compareResumeReports(reportA, reportB) {
  const skillsA = new Set((reportA.detectedSkills || []).map((s) => s.canonical));
  const skillsB = new Set((reportB.detectedSkills || []).map((s) => s.canonical));

  const addedSkills = Array.from(skillsB).filter((s) => !skillsA.has(s));
  const removedSkills = Array.from(skillsA).filter((s) => !skillsB.has(s));

  return {
    older: {
      id: reportA._id?.toString(),
      fileName: reportA.fileName,
      createdAt: reportA.createdAt,
      overallScore: reportA.overallScore,
      atsScore: reportA.atsScore,
    },
    newer: {
      id: reportB._id?.toString(),
      fileName: reportB.fileName,
      createdAt: reportB.createdAt,
      overallScore: reportB.overallScore,
      atsScore: reportB.atsScore,
    },
    deltas: {
      overallScoreDelta: (reportB.overallScore || 0) - (reportA.overallScore || 0),
      atsScoreDelta: (reportB.atsScore || 0) - (reportA.atsScore || 0),
      impactDelta: (reportB.sectionsScore?.impact || 0) - (reportA.sectionsScore?.impact || 0),
      skillsDelta: (reportB.sectionsScore?.skills || 0) - (reportA.sectionsScore?.skills || 0),
    },
    addedSkills,
    removedSkills,
  };
}

export function formatResumeReportText(report) {
  return [
    `ASCENDRA — Resume Intelligence Report ("Rise ready.")`,
    `File: ${report.fileName}`,
    `Target Role: ${report.targetRole}`,
    `Date: ${new Date(report.createdAt).toLocaleString()}`,
    `Mode: ${report.aiMode} | Note: ATS-style score is a transparent rubric estimate, not an external commercial ATS result.`,
    ``,
    `Overall Match Score: ${report.overallScore}/100`,
    `ATS-Style Score: ${report.atsScore}/100`,
    `Formula Breakdown -> Keyword Match: ${report.atsFormulaBreakdown?.keywordMatch ?? 0}%, Impact Metrics: ${report.atsFormulaBreakdown?.impactMetrics ?? 0}%, Section Completeness: ${report.atsFormulaBreakdown?.sectionCompleteness ?? 0}%, Readability: ${report.atsFormulaBreakdown?.readability ?? 0}%`,
    ``,
    `Overview:`,
    report.overviewSummary || '',
    ``,
    `Detected Skills (${(report.detectedSkills || []).length}):`,
    (report.detectedSkills || []).map((s) => `- ${s.canonical} (${s.category})`).join('\n'),
    ``,
    `Missing Keywords:`,
    (report.missingKeywords || []).join(', ') || 'None',
    ``,
    `Strengths:`,
    ...(report.strengths || []).map((s) => `- ${s}`),
    ``,
    `Actionable Improvements:`,
    ...(report.improvements || []).map((s) => `- ${s}`),
  ].join('\n');
}
