import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  College,
  CollegeAssessment,
  Department,
  InterviewExperience,
  normalizeCollegeName,
  PlacementDrive,
  PlacementRecord,
  Post,
  User,
} from '../models/index.js';
import { logger } from '../utils/logger.js';

export { normalizeCollegeName };

export function extractDomain(urlOrDomain = '') {
  const raw = String(urlOrDomain || '').trim().toLowerCase();
  if (!raw) return '';
  try {
    const withProto = raw.startsWith('http') ? raw : `https://${raw}`;
    const host = new URL(withProto).hostname.replace(/^www\./, '');
    return host || '';
  } catch {
    return raw.replace(/^www\./, '').split('/')[0];
  }
}

function inferCollegeType(name = '', externalType = '') {
  const lower = name.toLowerCase();
  if (lower.includes('indian institute of technology') || /\biit\b/.test(lower)) return 'IIT';
  if (lower.includes('national institute of technology') || /\bnit\b/.test(lower)) return 'NIT';
  if (lower.includes('institute of information technology') || /\biiit\b/.test(lower)) return 'IIIT';
  if (lower.includes('engineering')) return 'Engineering College';
  if (lower.includes('university')) return 'University';
  if (externalType === 'education') return 'University';
  return 'Engineering College';
}

function buildUniqueCodeCandidate({ acronyms = [], name = '', city = '', recordId = '' }) {
  const primaryAcronym = (acronyms[0] || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 14);
  if (primaryAcronym && primaryAcronym.length >= 2) {
    return primaryAcronym;
  }
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !['the', 'and', 'for', 'institute', 'college'].includes(w.toLowerCase()));
  const initials = words
    .map((w) => w[0].toUpperCase())
    .join('')
    .slice(0, 8);
  const hashSuffix = crypto
    .createHash('sha1')
    .update(recordId || `${name}-${city}`)
    .digest('hex')
    .slice(0, 4)
    .toUpperCase();
  return `${initials || 'IND'}-${hashSuffix}`.slice(0, 24);
}

/**
 * Matches incoming real college candidate against existing MongoDB records using
 * sourceRecordId, rorId, official domain, normalized name, or alias matching.
 */
export function findExistingCollegeMatch(candidate, existingIndex) {
  if (candidate.sourceRecordId && existingIndex.bySourceId.has(candidate.sourceRecordId)) {
    return existingIndex.bySourceId.get(candidate.sourceRecordId);
  }
  if (candidate.rorId && existingIndex.byRorId.has(candidate.rorId)) {
    return existingIndex.byRorId.get(candidate.rorId);
  }
  if (candidate.domain && existingIndex.byDomain.has(candidate.domain)) {
    return existingIndex.byDomain.get(candidate.domain);
  }
  const norm = normalizeCollegeName(candidate.name);
  if (norm && existingIndex.byNormalizedName.has(norm)) {
    return existingIndex.byNormalizedName.get(norm);
  }
  for (const alias of candidate.aliases || []) {
    const normAlias = normalizeCollegeName(alias);
    if (normAlias && existingIndex.byNormalizedName.has(normAlias)) {
      return existingIndex.byNormalizedName.get(normAlias);
    }
  }
  return null;
}

function buildCollegeLookupIndex(existingColleges) {
  const bySourceId = new Map();
  const byRorId = new Map();
  const byDomain = new Map();
  const byNormalizedName = new Map();
  const usedCodes = new Set();

  for (const col of existingColleges) {
    if (col.code) usedCodes.add(col.code.toUpperCase());
    if (col.sourceRecordId) bySourceId.set(col.sourceRecordId, col);
    if (col.rorId) byRorId.set(col.rorId, col);
    const d = extractDomain(col.domain || col.website);
    if (d) byDomain.set(d, col);

    const norm = col.normalizedName || normalizeCollegeName(col.name);
    if (norm) byNormalizedName.set(norm, col);

    // Also index explicit short form inside existing parentheses e.g. "Delhi Technological University (DTU)"
    const shortMatch = String(col.name || '').match(/\(([^)]+)\)/);
    if (shortMatch?.[1]) {
      byNormalizedName.set(normalizeCollegeName(shortMatch[1]), col);
    }
    for (const al of col.aliases || []) {
      const n = normalizeCollegeName(al);
      if (n) byNormalizedName.set(n, col);
    }
  }

  return { bySourceId, byRorId, byDomain, byNormalizedName, usedCodes };
}

function reserveUniqueCode(candidate, usedCodes) {
  let base = buildUniqueCodeCandidate(candidate);
  if (!usedCodes.has(base)) {
    usedCodes.add(base);
    return base;
  }
  const cityTag = String(candidate.city || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  if (cityTag) {
    const withCity = `${base}-${cityTag}`.slice(0, 24);
    if (!usedCodes.has(withCity)) {
      usedCodes.add(withCity);
      return withCity;
    }
  }
  let counter = 2;
  while (usedCodes.has(`${base}-${counter}`.slice(0, 24))) {
    counter += 1;
  }
  const code = `${base}-${counter}`.slice(0, 24);
  usedCodes.add(code);
  return code;
}

export async function fetchOpenAlexIndianInstitutions({ maxPages = 4, perPage = 100, mailto = '' } = {}) {
  const results = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const mailParam = mailto ? `&mailto=${encodeURIComponent(mailto)}` : '';
    const url = `https://api.openalex.org/institutions?filter=country_code:IN,type:education&sort=works_count:desc&per-page=${perPage}&page=${page}${mailParam}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) {
      throw new Error(`OpenAlex HTTP ${res.status}`);
    }
    const json = await res.json();
    const pageItems = json.results || [];
    if (!pageItems.length) break;

    for (const item of pageItems) {
      if (!item.display_name) continue;
      results.push({
        name: String(item.display_name).trim(),
        aliases: Array.from(
          new Set([
            ...(item.display_name_acronyms || []),
            ...(item.display_name_alternatives || []),
          ])
        )
          .filter((a) => a && /^[A-Za-z0-9\s.&()-]+$/.test(a) && a !== item.display_name)
          .slice(0, 8),
        acronyms: item.display_name_acronyms || [],
        sourceRecordId: item.id || '',
        rorId: item.ror || '',
        city: item.geo?.city || '',
        state: item.geo?.region || '',
        country: item.geo?.country || 'India',
        website: item.homepage_url || '',
        domain: extractDomain(item.homepage_url || ''),
        logoUrl: item.image_thumbnail_url || '',
        collegeType: inferCollegeType(item.display_name, item.type),
        sourceName: 'OpenAlex Institutions Registry',
        sourceUrl: item.id || 'https://api.openalex.org/institutions',
      });
    }
  }
  return results;
}

export async function fetchHipoLabsIndianInstitutions() {
  const url = 'http://universities.hipolabs.com/search?country=India';
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`HipoLabs HTTP ${res.status}`);
  }
  const items = await res.json();
  if (!Array.isArray(items)) return [];

  return items
    .filter((item) => item?.name)
    .map((item) => {
      const homepage = item.web_pages?.[0] || '';
      const domain = extractDomain(item.domains?.[0] || homepage);
      return {
        name: String(item.name).trim(),
        aliases: [],
        acronyms: [],
        sourceRecordId: domain ? `hipolabs:${domain}` : `hipolabs:${normalizeCollegeName(item.name)}`,
        rorId: '',
        city: '',
        state: item['state-province'] || '',
        country: 'India',
        website: homepage,
        domain,
        logoUrl: '',
        collegeType: inferCollegeType(item.name),
        sourceName: 'HipoLabs Universities API',
        sourceUrl: 'http://universities.hipolabs.com/search?country=India',
      };
    });
}

/**
 * Non-destructively synchronizes genuine Indian higher-education institutions into MongoDB.
 * Preserves existing records & ObjectIds, deduplicates by source ID, ROR, domain, normalized name & aliases,
 * and keeps newly imported institutions clearly distinguished as `dataOrigin: 'source_imported'`.
 */
export async function syncRealIndianColleges({
  maxPages = 4,
  includeHipoLabs = true,
  mailto = process.env.COLLEGE_OPENALEX_MAILTO || '',
} = {}) {
  const errors = [];
  let openAlexCandidates = [];
  let hipoCandidates = [];

  try {
    openAlexCandidates = await fetchOpenAlexIndianInstitutions({ maxPages, mailto });
  } catch (err) {
    logger.warn({ err: err.message }, 'OpenAlex college sync failed');
    errors.push(`OpenAlex: ${err.message}`);
  }

  if (includeHipoLabs) {
    try {
      hipoCandidates = await fetchHipoLabsIndianInstitutions();
    } catch (err) {
      logger.warn({ err: err.message }, 'HipoLabs college sync failed');
      errors.push(`HipoLabs: ${err.message}`);
    }
  }

  const allCandidates = [...openAlexCandidates, ...hipoCandidates];
  const existingColleges = await College.find().lean();
  const existingPreservedCount = existingColleges.length;
  const index = buildCollegeLookupIndex(existingColleges);

  let insertedCount = 0;
  let updatedCount = 0;
  let duplicatesSkippedCount = 0;
  const now = new Date();

  for (const cand of allCandidates) {
    const matched = findExistingCollegeMatch(cand, index);

    if (matched) {
      const mergedAliases = Array.from(
        new Set([...(matched.aliases || []), ...(cand.aliases || [])])
      ).slice(0, 12);

      const updates = {
        aliases: mergedAliases,
        lastSyncedAt: now,
      };
      if (!matched.rorId && cand.rorId) updates.rorId = cand.rorId;
      if (!matched.sourceRecordId && cand.sourceRecordId) updates.sourceRecordId = cand.sourceRecordId;
      if (!matched.domain && cand.domain) updates.domain = cand.domain;
      if (!matched.website && cand.website) updates.website = cand.website;
      if (!matched.city && cand.city) updates.city = cand.city;
      if (!matched.state && cand.state) updates.state = cand.state;
      if (!matched.logoUrl && cand.logoUrl) updates.logoUrl = cand.logoUrl;
      if (!matched.location && (cand.city || cand.state)) {
        updates.location = [cand.city, cand.state].filter(Boolean).join(', ');
      }
      if (!matched.sourceName && cand.sourceName) updates.sourceName = cand.sourceName;
      if (!matched.sourceUrl && cand.sourceUrl) updates.sourceUrl = cand.sourceUrl;

      await College.updateOne({ _id: matched._id }, { $set: updates });
      duplicatesSkippedCount += 1;
      updatedCount += 1;
      continue;
    }

    const code = reserveUniqueCode(cand, index.usedCodes);
    const location = [cand.city, cand.state].filter(Boolean).join(', ');
    const created = await College.create({
      name: cand.name,
      normalizedName: normalizeCollegeName(cand.name),
      aliases: cand.aliases || [],
      code,
      collegeType: cand.collegeType,
      domain: cand.domain || '',
      city: cand.city || '',
      state: cand.state || '',
      country: cand.country || 'India',
      location,
      website: cand.website || '',
      logoUrl: cand.logoUrl || '',
      sourceName: cand.sourceName,
      sourceRecordId: cand.sourceRecordId || undefined,
      rorId: cand.rorId || undefined,
      sourceUrl: cand.sourceUrl,
      lastSyncedAt: now,
      dataOrigin: 'source_imported',
      verificationStatus: 'PENDING',
      isActive: true,
      isSample: false,
    });

    const plain = created.toObject();
    if (plain.sourceRecordId) index.bySourceId.set(plain.sourceRecordId, plain);
    if (plain.rorId) index.byRorId.set(plain.rorId, plain);
    if (plain.domain) index.byDomain.set(plain.domain, plain);
    if (plain.normalizedName) index.byNormalizedName.set(plain.normalizedName, plain);
    insertedCount += 1;
  }

  return {
    fetchedFromOpenAlex: openAlexCandidates.length,
    fetchedFromHipoLabs: hipoCandidates.length,
    insertedCount,
    updatedCount,
    duplicatesSkippedCount,
    existingPreservedCount,
    errors,
  };
}

export async function findDuplicateCollegeGroups() {
  const colleges = await College.find()
    .select('name code normalizedName domain city state dataOrigin verificationStatus isSample')
    .lean();

  const byNorm = new Map();
  for (const c of colleges) {
    const key = c.normalizedName || normalizeCollegeName(c.name);
    if (!key) continue;
    if (!byNorm.has(key)) byNorm.set(key, []);
    byNorm.get(key).push({ ...c, id: c._id.toString() });
  }

  return Array.from(byNorm.entries())
    .filter(([, group]) => group.length > 1)
    .map(([normalizedKey, records]) => ({ normalizedKey, records }));
}

export async function mergeDuplicateCollege({ keepId, mergeId }) {
  if (!mongoose.isValidObjectId(keepId) || !mongoose.isValidObjectId(mergeId) || keepId === mergeId) {
    throw new Error('Provide two distinct valid college IDs to merge.');
  }
  const [keepCol, mergeCol] = await Promise.all([
    College.findById(keepId),
    College.findById(mergeId),
  ]);
  if (!keepCol || !mergeCol) {
    throw new Error('One or both colleges were not found.');
  }

  const mergeObjId = mergeCol._id;
  const keepObjId = keepCol._id;

  await Promise.all([
    User.updateMany({ collegeId: mergeObjId }, { $set: { collegeId: keepObjId } }),
    User.updateMany(
      { interestedCollegeIds: mergeObjId },
      { $addToSet: { interestedCollegeIds: keepObjId } }
    ),
    Department.updateMany({ collegeId: mergeObjId }, { $set: { collegeId: keepObjId } }),
    PlacementRecord.updateMany({ collegeId: mergeObjId }, { $set: { collegeId: keepObjId } }),
    PlacementDrive.updateMany({ collegeId: mergeObjId }, { $set: { collegeId: keepObjId } }),
    InterviewExperience.updateMany({ collegeId: mergeObjId }, { $set: { collegeId: keepObjId } }),
    CollegeAssessment.updateMany({ collegeId: mergeObjId }, { $set: { collegeId: keepObjId } }),
    Post.updateMany({ collegeId: mergeObjId }, { $set: { collegeId: keepObjId } }),
  ]);

  await User.updateMany(
    { interestedCollegeIds: mergeObjId },
    { $pull: { interestedCollegeIds: mergeObjId } }
  );

  keepCol.aliases = Array.from(
    new Set([...(keepCol.aliases || []), mergeCol.name, ...(mergeCol.aliases || [])])
  ).slice(0, 15);
  await keepCol.save();
  await College.deleteOne({ _id: mergeObjId });

  return { keptId: keepId, removedId: mergeId, mergedName: mergeCol.name };
}
