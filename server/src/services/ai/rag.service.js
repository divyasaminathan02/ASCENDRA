import crypto from 'crypto';
import { z } from 'zod';
import { env } from '../../config/env.js';
import {
  Company,
  InterviewExperience,
  KnowledgeDocument,
  PlacementDrive,
  PlacementRecord,
  Question,
} from '../../models/index.js';
import {
  cosineSimilarity,
  generateEmbedding,
  generateStructuredJson,
} from './geminiClient.js';
import { PROMPT_TEMPLATES } from './promptTemplates.js';

export function chunkText(text, maxChunkSize = 900, overlap = 120) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChunkSize) return [cleaned];

  const chunks = [];
  let start = 0;
  while (start < cleaned.length) {
    const end = Math.min(cleaned.length, start + maxChunkSize);
    chunks.push(cleaned.slice(start, end).trim());
    if (end >= cleaned.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

export function hashContent(text) {
  return crypto.createHash('sha256').update(String(text || '')).digest('hex');
}

async function upsertChunk({
  collegeId,
  sourceType,
  sourceId,
  sourceTitle,
  companyId,
  companyName = '',
  role = '',
  roundType = '',
  topic = '',
  difficulty = '',
  chunkIndex,
  content,
  isApproved = true,
  isSample = false,
  userId,
}) {
  const contentHash = hashContent(
    `${collegeId}:${sourceType}:${sourceId}:${chunkIndex}:${content}`
  );

  const existing = await KnowledgeDocument.findOne({
    collegeId,
    sourceType,
    sourceId: String(sourceId),
    chunkIndex,
  });

  if (existing && existing.contentHash === contentHash && existing.embedding?.length > 0) {
    return { action: 'skipped', doc: existing };
  }

  const emb = await generateEmbedding({ text: content, userId, collegeId });

  const doc = await KnowledgeDocument.findOneAndUpdate(
    { collegeId, sourceType, sourceId: String(sourceId), chunkIndex },
    {
      $set: {
        sourceTitle,
        companyId: companyId || undefined,
        companyName,
        role,
        roundType,
        topic,
        difficulty,
        content,
        contentHash,
        embedding: emb.embedding,
        embeddingModel: emb.model,
        embeddingDimensions: emb.embedding.length,
        embeddingUpdatedAt: new Date(),
        isApproved,
        isSample,
      },
    },
    { upsert: true, new: true }
  );

  return { action: existing ? 'updated' : 'created', doc };
}

export async function reindexCollegeKnowledgeBase({ collegeId, userId }) {
  const stats = { created: 0, updated: 0, skipped: 0 };

  const [companies, drives, questions, experiences, verifiedPlacementRecords] = await Promise.all([
    Company.find({ $or: [{ collegeId }, { isGlobalCatalog: true }] }).limit(120).lean(),
    PlacementDrive.find({ collegeId }).populate('companyId', 'name').lean(),
    Question.find({ collegeId }).populate('companyId', 'name').lean(),
    InterviewExperience.find({ collegeId, verificationStatus: 'approved' }).lean(),
    PlacementRecord.find({ collegeId, verificationStatus: 'VERIFIED' })
      .populate('companyId', 'name')
      .lean(),
  ]);

  for (const c of companies) {
    const raw = [
      `Company: ${c.name} (${c.industry}, tier: ${c.tier}).`,
      `Average Package: ${c.averagePackageLpa} LPA. Roles: ${(c.rolesOffered || []).join(', ')}.`,
      `Required Skills: ${(c.requiredSkills || []).join(', ')}.`,
      `Eligibility: Min CGPA ${c.eligibilitySummary?.minCgpa ?? 6.5}, Branches: ${(
        c.eligibilitySummary?.allowedBranches || []
      ).join(', ')}.`,
      `Hiring Rounds: ${(c.hiringRoundsTemplate || [])
        .map((r) => `${r.name} (${r.type}): ${r.summary}`)
        .join(' | ')}.`,
      c.description || '',
    ].join(' ');

    const chunks = chunkText(raw);
    for (let i = 0; i < chunks.length; i++) {
      const r = await upsertChunk({
        collegeId,
        sourceType: 'company',
        sourceId: c._id,
        sourceTitle: `${c.name} Company Profile`,
        companyId: c._id,
        companyName: c.name,
        role: (c.rolesOffered || [])[0] || '',
        topic: (c.requiredSkills || []).slice(0, 3).join(', '),
        chunkIndex: i,
        content: chunks[i],
        isSample: Boolean(c.isSample),
        userId,
      });
      stats[r.action]++;
    }
  }

  for (const pr of verifiedPlacementRecords) {
    const compName = pr.companyId?.name || 'Company';
    const branches = (pr.eligibleBranches || []).length
      ? pr.eligibleBranches.join(', ')
      : 'Not published by the college';
    const roleTitles = (pr.roles || []).map((r) => r.title).join(', ') || 'Not published by the college';
    const roundNames = (pr.rounds || []).map((r) => `${r.order}. ${r.name}`).join(' -> ') || 'Not published by the college';
    const raw = `Verified College Placement Record (${pr.academicYear}): ${compName}. Source: ${pr.sourceName} (${pr.sourceUrl}). Branches: ${branches}. Roles: ${roleTitles}. Rounds: ${roundNames}.`;
    const r = await upsertChunk({
      collegeId,
      sourceType: 'curated',
      sourceId: `pr-${pr._id}`,
      sourceTitle: `${compName} Verified Placement Record (${pr.academicYear})`,
      companyId: pr.companyId?._id,
      companyName: compName,
      chunkIndex: 0,
      content: raw,
      isSample: Boolean(pr.isSample),
      userId,
    });
    stats[r.action]++;
  }

  for (const d of drives) {
    const compName = d.companyId?.name || d.title;
    const raw = `Drive: ${d.title}. Company: ${compName}. Role: ${d.role}. Package: ${d.packageLpa} LPA. Location: ${d.location} (${d.workMode}). Min CGPA: ${d.eligibility?.minCgpa ?? 6.0}. ${d.description || ''}`;
    const r = await upsertChunk({
      collegeId,
      sourceType: 'drive',
      sourceId: d._id,
      sourceTitle: d.title,
      companyId: d.companyId?._id,
      companyName: compName,
      role: d.role,
      chunkIndex: 0,
      content: raw,
      isSample: Boolean(d.isSample),
      userId,
    });
    stats[r.action]++;
  }

  for (const q of questions) {
    const compName = q.companyId?.name || '';
    const raw = `Reported Question: ${q.title}. Prompt: ${q.prompt}. Category: ${q.category}. Topic: ${
      q.dsaTopic || q.category
    }. Difficulty: ${q.difficulty}. Round: ${q.roundType}. Reported by ${q.reportedCount || 1} students. ${
      q.sampleAnswer ? `Hint: ${q.sampleAnswer}` : ''
    }`;
    const r = await upsertChunk({
      collegeId,
      sourceType: 'question',
      sourceId: q._id,
      sourceTitle: q.title,
      companyId: q.companyId?._id,
      companyName: compName,
      roundType: q.roundType,
      topic: q.dsaTopic || q.category,
      difficulty: q.difficulty,
      chunkIndex: 0,
      content: raw,
      isSample: Boolean(q.isSample),
      userId,
    });
    stats[r.action]++;
  }

  for (const exp of experiences) {
    const raw = `Approved Student/Alumni Experience at ${exp.companyName} for ${exp.role} (${
      exp.year
    }). Outcome: ${exp.outcome}. Difficulty: ${exp.difficulty}. Rounds: ${(exp.roundsSummary || [])
      .map((r) => `${r.roundName}: ${r.notes}`)
      .join(' | ')}. Questions: ${(exp.questionsAsked || []).join('; ')}. Tips: ${exp.tips || ''}`;

    const chunks = chunkText(raw);
    for (let i = 0; i < chunks.length; i++) {
      const r = await upsertChunk({
        collegeId,
        sourceType: 'experience',
        sourceId: exp._id,
        sourceTitle: `${exp.companyName} — ${exp.role} (${exp.year}) Experience`,
        companyId: exp.companyId,
        companyName: exp.companyName,
        role: exp.role,
        difficulty: exp.difficulty,
        chunkIndex: i,
        content: chunks[i],
        isSample: Boolean(exp.isSample),
        userId,
      });
      stats[r.action]++;
    }
  }

  return stats;
}

export async function addCuratedKnowledgeDoc({
  collegeId,
  title,
  companyName = '',
  role = '',
  topic = '',
  difficulty = '',
  content,
  userId,
}) {
  const sourceId = `curated-${Date.now()}`;
  const chunks = chunkText(content);
  const created = [];
  for (let i = 0; i < chunks.length; i++) {
    const res = await upsertChunk({
      collegeId,
      sourceType: 'curated',
      sourceId,
      sourceTitle: title,
      companyName,
      role,
      topic,
      difficulty,
      chunkIndex: i,
      content: chunks[i],
      isApproved: true,
      isSample: false,
      userId,
    });
    created.push(res.doc);
  }
  return created;
}

export function scoreKeywordOverlap(queryText, doc) {
  const tokens = String(queryText || '')
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return 0;

  const haystack = `${doc.sourceTitle} ${doc.companyName} ${doc.role} ${doc.topic} ${doc.content}`.toLowerCase();
  let matches = 0;
  for (const token of tokens) {
    if (haystack.includes(token)) matches++;
  }
  return matches / tokens.length;
}

export async function retrieveKnowledgeContext({
  collegeId,
  query,
  companyName = '',
  role = '',
  roundType = '',
  topic = '',
  difficulty = '',
  topK = 6,
  userId,
}) {
  const compositeQuery = [query, companyName, role, roundType, topic, difficulty]
    .filter(Boolean)
    .join(' ');

  // Use MongoDB Atlas $vectorSearch when explicitly enabled
  if (env.USE_ATLAS_VECTOR_SEARCH) {
    try {
      const emb = await generateEmbedding({ text: compositeQuery, userId, collegeId });
      const filter = { collegeId, isApproved: true };
      if (companyName) filter.companyName = companyName;
      if (roundType) filter.roundType = roundType;

      const vectorResults = await KnowledgeDocument.aggregate([
        {
          $vectorSearch: {
            index: env.MONGODB_VECTOR_INDEX,
            path: 'embedding',
            queryVector: emb.embedding,
            numCandidates: 40,
            limit: topK,
            filter,
          },
        },
        {
          $project: {
            sourceType: 1,
            sourceTitle: 1,
            companyName: 1,
            role: 1,
            roundType: 1,
            topic: 1,
            difficulty: 1,
            content: 1,
            isSample: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ]);

      if (vectorResults.length > 0) {
        return {
          retrievalMode: 'atlas-vector-search',
          results: vectorResults,
        };
      }
    } catch {
      // Fall through cleanly to local cosine + keyword hybrid search
    }
  }

  // Local / hybrid vector + keyword retrieval fallback
  const mongoFilter = { collegeId, isApproved: true };
  if (roundType) mongoFilter.roundType = roundType;
  if (difficulty) mongoFilter.difficulty = difficulty;

  const candidates = await KnowledgeDocument.find(mongoFilter).limit(250).lean();
  if (candidates.length === 0) {
    return { retrievalMode: 'hybrid-empty', results: [] };
  }

  const queryEmb = await generateEmbedding({ text: compositeQuery, userId, collegeId });

  const scored = candidates
    .map((doc) => {
      const vecScore =
        doc.embedding?.length === queryEmb.embedding.length
          ? Math.max(0, cosineSimilarity(queryEmb.embedding, doc.embedding))
          : 0;
      const kwScore = scoreKeywordOverlap(compositeQuery, doc);
      const companyBoost =
        companyName && doc.companyName?.toLowerCase().includes(companyName.toLowerCase()) ? 0.35 : 0;
      const roleBoost = role && doc.role?.toLowerCase().includes(role.toLowerCase()) ? 0.15 : 0;
      const topicBoost = topic && doc.topic?.toLowerCase().includes(topic.toLowerCase()) ? 0.15 : 0;

      const score = Number((vecScore * 0.45 + kwScore * 0.4 + companyBoost + roleBoost + topicBoost).toFixed(4));
      return {
        id: doc._id?.toString(),
        sourceType: doc.sourceType,
        sourceTitle: doc.sourceTitle,
        companyName: doc.companyName,
        role: doc.role,
        roundType: doc.roundType,
        topic: doc.topic,
        difficulty: doc.difficulty,
        content: doc.content,
        isSample: Boolean(doc.isSample),
        score,
      };
    })
    .filter((item) => item.score > 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return {
    retrievalMode: queryEmb.usedFallback ? 'hybrid-keyword-hash' : 'hybrid-gemini-cosine',
    results: scored,
  };
}

const ragGenSchema = z.object({
  answer: z.string().min(1),
  hasSufficientContext: z.boolean(),
  aiPracticeQuestions: z
    .array(
      z.object({
        question: z.string().min(1),
        topic: z.string().default('General'),
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
      })
    )
    .default([]),
  studyRecommendations: z.array(z.string()).default([]),
});

export async function queryRagAssistant({
  collegeId,
  userId,
  query,
  companyName = '',
  targetRole = '',
  roundType = '',
  topic = '',
  difficulty = '',
}) {
  const retrieval = await retrieveKnowledgeContext({
    collegeId,
    query,
    companyName,
    role: targetRole,
    roundType,
    topic,
    difficulty,
    topK: 6,
    userId,
  });

  if (retrieval.results.length === 0) {
    return {
      answer:
        'No matching approved company records, questions, or experiences were found in your college knowledge base for that query yet. Try re-indexing the Knowledge Base in Admin or broadening your company/role filter.',
      hasSufficientContext: false,
      retrievalMode: retrieval.retrievalMode,
      aiMode: 'fallback',
      previouslyReportedQuestions: [],
      aiPracticeQuestions: [],
      studyRecommendations: [
        'Explore the Companies directory to inspect available campus hiring rounds.',
        'Use the Study Planner & DSA Tracker to practice core problem-solving topics.',
      ],
      sources: [],
    };
  }

  const reportedQuestions = retrieval.results
    .filter((r) => r.sourceType === 'question')
    .map((r) => ({
      title: r.sourceTitle,
      companyName: r.companyName,
      difficulty: r.difficulty || 'medium',
      sourceLabel: 'Previously Reported Question',
      isSample: r.isSample,
    }));

  const contextBlock = retrieval.results
    .map(
      (r, idx) =>
        `[Source ${idx + 1} | ${r.sourceType.toUpperCase()} | ${r.sourceTitle}${
          r.isSample ? ' (SAMPLE)' : ''
        }]: ${r.content}`
    )
    .join('\n\n');

  const gen = await generateStructuredJson({
    serviceName: 'rag_assistant',
    systemPrompt: PROMPT_TEMPLATES.ragGeneration.system,
    userPrompt: PROMPT_TEMPLATES.ragGeneration.user({
      query,
      companyName,
      targetRole,
      retrievedChunks: contextBlock,
    }),
    schema: ragGenSchema,
    userId,
    collegeId,
    fallbackFn: () => ({
      answer: `Retrieved ${retrieval.results.length} matching knowledge base record(s) for ${
        companyName || targetRole || 'your query'
      }: ${retrieval.results
        .slice(0, 2)
        .map((r) => r.sourceTitle)
        .join('; ')}. Review the attributed sources below for verified campus details.`,
      hasSufficientContext: true,
      aiPracticeQuestions: [
        {
          question: `Practice explaining a core ${
            topic || targetRole || 'system or algorithm'
          } trade-off relevant to ${companyName || 'this role'}.`,
          topic: topic || 'Problem Solving',
          difficulty: difficulty || 'medium',
        },
      ],
      studyRecommendations: retrieval.results.slice(0, 3).map(
        (r) => `Review "${r.sourceTitle}" (${r.sourceType}) in your college knowledge base.`
      ),
    }),
  });

  return {
    answer: gen.data.answer,
    hasSufficientContext: gen.data.hasSufficientContext,
    retrievalMode: retrieval.retrievalMode,
    aiMode: gen.aiMode,
    previouslyReportedQuestions: reportedQuestions,
    aiPracticeQuestions: (gen.data.aiPracticeQuestions || []).map((q) => ({
      ...q,
      sourceLabel: 'AI-Generated Practice Question',
    })),
    studyRecommendations: (gen.data.studyRecommendations || []).map((rec) => ({
      text: rec,
      sourceLabel: 'General Preparation Recommendation',
    })),
    sources: retrieval.results.map((r) => ({
      id: r.id,
      sourceType: r.sourceType,
      sourceTitle: r.sourceTitle,
      companyName: r.companyName,
      score: r.score,
      isSample: r.isSample,
      snippet: r.content.slice(0, 220),
    })),
  };
}
