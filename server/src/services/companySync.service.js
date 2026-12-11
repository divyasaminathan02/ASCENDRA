import { env } from '../config/env.js';
import {
  Application,
  Company,
  InterviewExperience,
  PlacementDrive,
  PlacementRecord,
  Question,
  normalizeCompanyName,
} from '../models/index.js';
import { sanitizeDomain } from './companyLogo.service.js';
import { escapeRegex } from '../utils/regex.js';
import { recordAudit } from '../utils/audit.js';
import { Errors } from '../utils/AppError.js';

const WIKIDATA_SPARQL_ENDPOINT = 'https://query.wikidata.org/sparql';
const SPARQL_CACHE = new Map();
const SPARQL_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

export const DIRECTORY_INDUSTRY_FILTERS = [
  'Technology',
  'Consulting',
  'Banking and Finance',
  'Product-based companies',
  'IT Services',
  'Analytics',
  'Artificial Intelligence',
  'Semiconductor and Electronics',
  'Other industries',
];

function makeSlug(name = '') {
  return String(name || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function toHttpsWikimedia(url = '') {
  const val = String(url || '').trim();
  if (!val) return '';
  return val.startsWith('http://commons.wikimedia.org/')
    ? val.replace('http://', 'https://')
    : val;
}

export function extractDomainFromUrl(raw = '') {
  const val = String(raw || '').trim();
  if (!val) return '';
  try {
    const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    const parsed = new URL(withProto);
    return sanitizeDomain(parsed.hostname.replace(/^www\./, ''));
  } catch {
    return sanitizeDomain(val.replace(/^www\./, ''));
  }
}

function pickCanonicalWebsite(urls = []) {
  const clean = Array.from(new Set(urls.filter(Boolean)));
  if (clean.length === 0) return '';
  return clean.sort((a, b) => {
    const score = (u) => {
      let s = u.length;
      if (u.startsWith('https://')) s -= 20;
      if (/\/(en|us|in)\/?$/i.test(u)) s -= 5;
      try {
        const parsed = new URL(u);
        if (parsed.pathname === '/' || parsed.pathname === '') s -= 25;
      } catch {
        // ignore invalid url
      }
      return s;
    };
    return score(a) - score(b);
  })[0];
}

function mapIndustryLabelToCategory(industryText = '', descriptionText = '') {
  const combined = `${industryText} ${descriptionText}`.toLowerCase();
  if (/(artificial intelligence|machine learning|generative ai|deep learning|llm)/i.test(combined)) {
    return 'AI, Machine Learning & Generative AI';
  }
  if (/(semiconductor|microprocessor|integrated circuit|embedded|electronics|chipmaker)/i.test(combined)) {
    return 'Semiconductor, Electronics & Embedded Systems';
  }
  if (/(bank|financial|fintech|payment|insurance|investment|securities|credit)/i.test(combined)) {
    return 'Banking, Financial Services & Fintech';
  }
  if (/(consult|advisory|it services|outsourcing|professional services|information technology services)/i.test(combined)) {
    return 'IT Services & Consulting';
  }
  if (/(analytics|business intelligence|data science|market research)/i.test(combined)) {
    return 'Data Analytics & Business Intelligence';
  }
  if (/(cybersecurity|network security|antivirus|cloud security)/i.test(combined)) {
    return 'Cybersecurity & Networking';
  }
  if (/(e-commerce|ecommerce|retail|logistics|delivery|marketplace)/i.test(combined)) {
    return 'E-commerce, Retail & Logistics';
  }
  if (/(automotive|aerospace|electric vehicle|aviation|manufacturing)/i.test(combined)) {
    return 'Automotive, Aerospace & Industrial Technology';
  }
  if (/(healthcare|pharma|biotech|medical)/i.test(combined)) {
    return 'Healthcare, Pharmaceutical & Health Technology';
  }
  if (/(telecom|telecommunications|wireless|cloud infrastructure|isp)/i.test(combined)) {
    return 'Telecommunications & Cloud Infrastructure';
  }
  return 'Global Product-Based Technology';
}

export function buildIndustryFilterClause(selectedIndustry = '') {
  const val = String(selectedIndustry || '').trim();
  if (!val || val === 'all') return null;

  const map = {
    Technology:
      /technology|product-based|software|cloud|cybersecurity|internet|saas/i,
    Consulting: /consulting|advisory/i,
    'Banking and Finance': /bank|financial|fintech|finance|payment|insurance/i,
    'Product-based companies': /product-based/i,
    'IT Services': /it services|outsourcing|consulting/i,
    Analytics: /analytics|business intelligence|data/i,
    'Artificial Intelligence': /artificial intelligence|machine learning|generative ai|\bai\b/i,
    'Semiconductor and Electronics': /semiconductor|electronics|embedded/i,
  };

  if (val === 'Other industries') {
    const coreRx =
      /technology|product-based|software|consulting|bank|financial|fintech|it services|analytics|artificial intelligence|semiconductor|electronics/i;
    return {
      $and: [
        { primaryCategory: { $not: coreRx } },
        { industry: { $not: coreRx } },
      ],
    };
  }

  const rx = map[val];
  if (rx) {
    return {
      $or: [
        { primaryCategory: { $regex: rx } },
        { categories: { $regex: rx } },
        { industry: { $regex: rx } },
      ],
    };
  }

  const exactRx = new RegExp(`^${escapeRegex(val)}$`, 'i');
  return {
    $or: [
      { categories: { $regex: exactRx } },
      { primaryCategory: { $regex: exactRx } },
      { industry: { $regex: exactRx } },
    ],
  };
}

export async function runWikidataSparql(sparql, { cacheKey = '', timeoutMs = 15000 } = {}) {
  const effectiveKey = cacheKey || sparql;
  const cached = SPARQL_CACHE.get(effectiveKey);
  if (cached && Date.now() - cached.cachedAt < SPARQL_CACHE_TTL_MS) {
    return { bindings: cached.bindings, cached: true };
  }

  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(
        `${WIKIDATA_SPARQL_ENDPOINT}?format=json&query=${encodeURIComponent(sparql)}`,
        {
          signal: controller.signal,
          headers: {
            'User-Agent':
              env.WIKIDATA_USER_AGENT ||
              'AscendraCompanySync/1.0 (https://github.com/divyasaminathan02/ASCENDRA)',
            Accept: 'application/sparql-results+json',
          },
        }
      );

      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`Wikidata HTTP ${response.status}`);
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
        continue;
      }

      if (!response.ok) {
        throw new Error(`Wikidata returned status ${response.status}`);
      }

      const payload = await response.json();
      const bindings = Array.isArray(payload?.results?.bindings) ? payload.results.bindings : [];
      SPARQL_CACHE.set(effectiveKey, { bindings, cachedAt: Date.now() });
      return { bindings, cached: false };
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('Wikidata query failed');
}

function groupWikidataBindings(bindings = []) {
  const byQid = new Map();
  for (const row of bindings) {
    const uri = row.item?.value || '';
    const qid = uri.split('/').pop();
    if (!qid || !/^Q\d+$/.test(qid)) continue;

    const existing = byQid.get(qid) || {
      qid,
      sourceUrl: `https://www.wikidata.org/wiki/${qid}`,
      name: row.itemLabel?.value || '',
      description: row.itemDescription?.value || '',
      websites: [],
      logos: [],
      headquarters: row.hqLabel?.value || '',
      country: row.countryLabel?.value || '',
      industries: [],
      companyTypes: [],
    };

    if (row.website?.value) existing.websites.push(row.website.value);
    if (row.logo?.value) existing.logos.push(toHttpsWikimedia(row.logo.value));
    if (!existing.headquarters && row.hqLabel?.value) existing.headquarters = row.hqLabel.value;
    if (!existing.country && row.countryLabel?.value) existing.country = row.countryLabel.value;
    if (row.industryLabel?.value && !existing.industries.includes(row.industryLabel.value)) {
      existing.industries.push(row.industryLabel.value);
    }
    if (row.instanceLabel?.value && !existing.companyTypes.includes(row.instanceLabel.value)) {
      existing.companyTypes.push(row.instanceLabel.value);
    }

    byQid.set(qid, existing);
  }

  return Array.from(byQid.values()).map((entry) => {
    const website = pickCanonicalWebsite(entry.websites);
    const domain = extractDomainFromUrl(website);
    const nonWhiteLogo = entry.logos.find((u) => !/white\.(svg|png)/i.test(u)) || entry.logos[0] || '';
    const industry = entry.industries[0] || '';
    return {
      sourceRecordId: entry.qid,
      sourceUrl: entry.sourceUrl,
      name: entry.name,
      shortDescription: entry.description || '',
      website,
      domain,
      logoUrl: nonWhiteLogo,
      headquarters: entry.headquarters && entry.country && !entry.headquarters.includes(entry.country)
        ? `${entry.headquarters}, ${entry.country}`
        : entry.headquarters || '',
      country: entry.country || '',
      industry,
      companyType: entry.companyTypes[0] || '',
      primaryCategory: mapIndustryLabelToCategory(industry, entry.description),
    };
  });
}

export async function findMatchingGlobalCompany({ name, domain, sourceRecordId }) {
  const orClauses = [];
  if (sourceRecordId) {
    orClauses.push({ sourceRecordId: String(sourceRecordId).trim() });
  }
  const cleanDomain = sanitizeDomain(domain);
  if (cleanDomain) {
    orClauses.push({ domain: cleanDomain });
  }
  const normName = normalizeCompanyName(name);
  if (normName) {
    orClauses.push({ normalizedName: normName });
  }
  if (name) {
    orClauses.push({ name: { $regex: `^${escapeRegex(String(name).trim())}$`, $options: 'i' } });
    orClauses.push({ aliases: { $regex: `^${escapeRegex(String(name).trim())}$`, $options: 'i' } });
  }

  if (orClauses.length === 0) return null;
  return Company.findOne({ isGlobalCatalog: true, $or: orClauses });
}

async function fetchWikidataByWebsiteBatch(companies = []) {
  const urlCandidates = [];
  for (const company of companies) {
    const cleanDomain = sanitizeDomain(company.domain || company.website);
    if (!cleanDomain) continue;
    const bare = cleanDomain.replace(/^www\./, '');
    urlCandidates.push(`https://www.${bare}/`, `https://${bare}/`, `https://www.${bare}`, `https://${bare}`);
    if (company.website && /^https?:\/\//i.test(company.website)) {
      urlCandidates.push(company.website.trim());
    }
  }
  const uniqueUrls = Array.from(new Set(urlCandidates)).slice(0, 80);
  if (uniqueUrls.length === 0) return { records: [], cached: true };

  const valuesClause = uniqueUrls.map((u) => `<${u.replace(/[<>"]/g, '')}>`).join(' ');
  const sparql = `SELECT ?item ?itemLabel ?itemDescription ?website ?logo ?hqLabel ?countryLabel ?industryLabel ?instanceLabel WHERE {
  VALUES ?website { ${valuesClause} }
  ?item wdt:P856 ?website .
  OPTIONAL { ?item wdt:P154 ?logo . }
  OPTIONAL { ?item wdt:P159 ?hq . }
  OPTIONAL { ?item wdt:P17 ?country . }
  OPTIONAL { ?item wdt:P452 ?industry . }
  OPTIONAL { ?item wdt:P31 ?instance . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} LIMIT 180`;

  const { bindings, cached } = await runWikidataSparql(sparql, {
    cacheKey: `enrich:${uniqueUrls.slice(0, 12).join('|')}:${uniqueUrls.length}`,
  });
  return { records: groupWikidataBindings(bindings), cached };
}

async function fetchWikidataDiscoveryCompanies(limit = 40) {
  const safeLimit = Math.min(Math.max(Number(limit) || 40, 10), 60);
  const sparql = `SELECT DISTINCT ?item ?itemLabel ?itemDescription ?website ?logo ?hqLabel ?countryLabel ?industryLabel WHERE {
  {
    SELECT ?item ?website ?logo ?hq ?country ?industry WHERE {
      VALUES ?industry { wd:Q880371 wd:Q11661 wd:Q15911314 }
      ?item wdt:P452 ?industry .
      ?item wdt:P31 wd:Q4830453 .
      ?item wdt:P856 ?website .
      ?item wdt:P154 ?logo .
      ?item wdt:P17 wd:Q668 .
      OPTIONAL { ?item wdt:P159 ?hq . }
      OPTIONAL { ?item wdt:P17 ?country . }
    } LIMIT ${safeLimit}
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;

  const { bindings, cached } = await runWikidataSparql(sparql, {
    cacheKey: `discover:${safeLimit}`,
    timeoutMs: 20000,
  });
  return { records: groupWikidataBindings(bindings), cached };
}

export async function syncCompaniesFromWikidata({
  actorId = null,
  mode = 'enrich_and_discover',
  discoverLimit = 35,
  enrichLimit = 120,
} = {}) {
  const stats = {
    enrichedExisting: 0,
    importedNew: 0,
    skippedDuplicates: 0,
    demoClassified: 0,
    cacheHits: 0,
    errors: [],
    provider: 'Wikidata SPARQL API (CC0)',
  };

  // Ensure any sample companies are cleanly labeled demo_data
  const sampleResult = await Company.updateMany(
    { isSample: true, dataClassification: { $ne: 'demo_data' } },
    { $set: { dataClassification: 'demo_data', sourceProvider: 'Sample Seed Data' } }
  );
  stats.demoClassified = sampleResult.modifiedCount || 0;

  if (mode === 'enrich' || mode === 'enrich_and_discover') {
    const candidates = await Company.find({
      isGlobalCatalog: true,
      isSample: { $ne: true },
      $or: [{ sourceRecordId: '' }, { headquarters: '' }, { country: '' }],
    })
      .select('name domain website aliases sourceRecordId dataClassification verificationStatus headquarters country companyType shortDescription description logoUrl')
      .limit(enrichLimit)
      .lean();

    const batches = [];
    for (let i = 0; i < candidates.length; i += 20) {
      batches.push({ index: i / 20 + 1, batch: candidates.slice(i, i + 20) });
    }

    // Run batches with bounded concurrency of 3 so 100+ domains finish in ~8-12s
    for (let c = 0; c < batches.length; c += 3) {
      const slice = batches.slice(c, c + 3);
      await Promise.all(
        slice.map(async ({ index, batch }) => {
          try {
            const { records, cached } = await fetchWikidataByWebsiteBatch(batch);
            if (cached) stats.cacheHits += 1;

            for (const record of records) {
              if (!record.name || !record.domain) continue;
              const existing = await findMatchingGlobalCompany({
                name: record.name,
                domain: record.domain,
                sourceRecordId: record.sourceRecordId,
              });
              if (!existing) continue;

              const updates = {
                sourceProvider: 'Wikidata SPARQL API',
                sourceRecordId: record.sourceRecordId,
                sourceUrl: record.sourceUrl,
                lastUpdated: new Date(),
              };
              if (!existing.headquarters && record.headquarters) updates.headquarters = record.headquarters;
              if (!existing.country && record.country) updates.country = record.country;
              if (!existing.companyType && record.companyType) updates.companyType = record.companyType;
              if (!existing.shortDescription && record.shortDescription) {
                updates.shortDescription = record.shortDescription;
              }
              if (!existing.description && record.shortDescription) {
                updates.description = record.shortDescription;
              }
              if (!existing.logoUrl && record.logoUrl) updates.logoUrl = record.logoUrl;
              if (existing.dataClassification !== 'officially_verified') {
                updates.dataClassification = 'source_imported';
                if (!existing.verificationStatus || existing.verificationStatus === 'UNVERIFIED') {
                  updates.verificationStatus = 'PENDING';
                }
              }
              if (actorId) updates.updatedBy = actorId;

              await Company.updateOne({ _id: existing._id }, { $set: updates });
              stats.enrichedExisting += 1;
            }
          } catch (err) {
            stats.errors.push(`Enrich batch ${index}: ${err.message}`);
          }
        })
      );
    }
  }

  if (mode === 'discover' || mode === 'enrich_and_discover') {
    try {
      const { records, cached } = await fetchWikidataDiscoveryCompanies(discoverLimit);
      if (cached) stats.cacheHits += 1;

      for (const record of records) {
        if (!record.name || /^Q\d+$/.test(record.name) || !record.domain) continue;
        const existing = await findMatchingGlobalCompany({
          name: record.name,
          domain: record.domain,
          sourceRecordId: record.sourceRecordId,
        });
        if (existing) {
          stats.skippedDuplicates += 1;
          continue;
        }

        const baseSlug = makeSlug(record.name);
        if (!baseSlug) continue;
        const slugCollision = await Company.exists({ isGlobalCatalog: true, slug: baseSlug });
        const slug = slugCollision ? `${baseSlug}-${record.sourceRecordId.toLowerCase()}` : baseSlug;

        await Company.create({
          collegeId: null,
          isGlobalCatalog: true,
          isSample: false,
          slug,
          name: record.name,
          normalizedName: normalizeCompanyName(record.name),
          primaryCategory: record.primaryCategory,
          categories: [record.primaryCategory],
          industry: record.industry || record.primaryCategory,
          companyType: record.companyType || '',
          domain: record.domain,
          website: record.website,
          logoUrl: record.logoUrl || `/api/companies/logo/${slug}`,
          logoProvider: record.logoUrl ? 'wikimedia-commons' : 'cached-favicon',
          headquarters: record.headquarters || '',
          country: record.country || '',
          shortDescription: record.shortDescription || '',
          description: record.shortDescription || '',
          source: 'Wikidata SPARQL API',
          sourceProvider: 'Wikidata SPARQL API',
          sourceRecordId: record.sourceRecordId,
          sourceUrl: record.sourceUrl,
          dataClassification: 'source_imported',
          verificationStatus: 'PENDING',
          createdBy: actorId || null,
          updatedBy: actorId || null,
          lastUpdated: new Date(),
        });
        stats.importedNew += 1;
      }
    } catch (err) {
      stats.errors.push(`Discovery query: ${err.message}`);
    }
  }

  return stats;
}

export async function findDuplicateCompanyGroups() {
  const companies = await Company.find({ isGlobalCatalog: true, isSample: { $ne: true } })
    .select(
      'name normalizedName domain website primaryCategory industry dataClassification verificationStatus sourceProvider sourceRecordId'
    )
    .sort({ name: 1 })
    .lean();

  const byDomain = new Map();
  const byNormName = new Map();

  for (const company of companies) {
    const cleanDomain = sanitizeDomain(company.domain || company.website);
    if (cleanDomain) {
      const list = byDomain.get(cleanDomain) || [];
      list.push(company);
      byDomain.set(cleanDomain, list);
    }
    const norm = company.normalizedName || normalizeCompanyName(company.name);
    if (norm && norm.length >= 2) {
      const list = byNormName.get(norm) || [];
      list.push(company);
      byNormName.set(norm, list);
    }
  }

  const seenGroupKeys = new Set();
  const groups = [];

  for (const [key, list] of [...byDomain.entries(), ...byNormName.entries()]) {
    if (list.length < 2) continue;
    const idsKey = list
      .map((c) => c._id.toString())
      .sort()
      .join('|');
    if (seenGroupKeys.has(idsKey)) continue;
    seenGroupKeys.add(idsKey);
    groups.push({
      matchKey: key,
      matchType: byDomain.has(key) && byDomain.get(key) === list ? 'domain' : 'normalized_name',
      companies: list.map((c) => ({ ...c, id: c._id.toString() })),
    });
  }

  return groups;
}

export async function mergeDuplicateCompanies({ keepId, mergeId, actorId, actorRole, req }) {
  if (!keepId || !mergeId || String(keepId) === String(mergeId)) {
    throw Errors.badRequest('Please pick two distinct company records to merge.');
  }

  const [keep, duplicate] = await Promise.all([
    Company.findById(keepId),
    Company.findById(mergeId),
  ]);

  if (!keep || !duplicate) {
    throw Errors.notFound('One or both company records were not found.');
  }

  const mergedAliases = Array.from(
    new Set([
      ...(keep.aliases || []),
      ...(duplicate.aliases || []),
      duplicate.name !== keep.name ? duplicate.name : null,
    ].filter(Boolean))
  );
  const mergedRoles = Array.from(new Set([...(keep.rolesOffered || []), ...(duplicate.rolesOffered || [])]));
  const mergedSkills = Array.from(new Set([...(keep.requiredSkills || []), ...(duplicate.requiredSkills || [])]));
  const mergedCategories = Array.from(new Set([...(keep.categories || []), ...(duplicate.categories || [])]));

  keep.aliases = mergedAliases;
  keep.rolesOffered = mergedRoles;
  keep.requiredSkills = mergedSkills;
  keep.categories = mergedCategories;

  for (const field of [
    'website',
    'domain',
    'careersUrl',
    'linkedinUrl',
    'logoUrl',
    'headquarters',
    'country',
    'industry',
    'companyType',
    'shortDescription',
    'detailedDescription',
    'description',
    'sourceRecordId',
    'sourceUrl',
  ]) {
    if (!keep[field] && duplicate[field]) {
      keep[field] = duplicate[field];
    }
  }
  keep.updatedBy = actorId || keep.updatedBy;
  keep.lastUpdated = new Date();
  await keep.save();

  // Safely move PlacementRecord references while guarding unique (collegeId, companyId, recruitmentYear)
  const dupRecords = await PlacementRecord.find({ companyId: duplicate._id });
  for (const rec of dupRecords) {
    const conflict = await PlacementRecord.findOne({
      collegeId: rec.collegeId,
      companyId: keep._id,
      recruitmentYear: rec.recruitmentYear,
    });
    if (conflict) {
      await PlacementRecord.deleteOne({ _id: rec._id });
    } else {
      rec.companyId = keep._id;
      await rec.save();
    }
  }

  await Promise.all([
    PlacementDrive.updateMany({ companyId: duplicate._id }, { $set: { companyId: keep._id } }),
    Question.updateMany({ companyId: duplicate._id }, { $set: { companyId: keep._id } }),
    InterviewExperience.updateMany(
      { companyId: duplicate._id },
      { $set: { companyId: keep._id, companyName: keep.name } }
    ),
    Application.updateMany({ companyId: duplicate._id }, { $set: { companyId: keep._id } }),
  ]);

  await Company.deleteOne({ _id: duplicate._id });

  await recordAudit({
    collegeId: req?.user?.collegeId || undefined,
    actorId,
    actorRole,
    action: 'COMPANY_MERGED',
    resourceType: 'Company',
    resourceId: keep._id,
    metadata: { mergedId: duplicate._id.toString(), mergedName: duplicate.name, keptName: keep.name },
    req,
  });

  return keep;
}
