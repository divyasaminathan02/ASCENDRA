import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCompanyName } from '../src/models/Company.js';
import { buildCandidateLogoUrls, sanitizeDomain } from '../src/services/companyLogo.service.js';
import {
  buildIndustryFilterClause,
  extractDomainFromUrl,
} from '../src/services/companySync.service.js';

test('normalizeCompanyName strips corporate suffixes and normalizes punctuation', () => {
  assert.equal(normalizeCompanyName('Tata Consultancy Services Ltd.'), 'tata consultancy');
  assert.equal(normalizeCompanyName('Infosys Limited'), 'infosys');
  assert.equal(normalizeCompanyName('Apple Inc.'), 'apple');
  assert.equal(normalizeCompanyName('Larsen & Toubro Technologies Pvt. Ltd.'), 'larsen and toubro');
});

test('extractDomainFromUrl and sanitizeDomain parse clean corporate hostnames', () => {
  assert.equal(extractDomainFromUrl('https://www.razorpay.com/careers/'), 'razorpay.com');
  assert.equal(sanitizeDomain('https://WWW.ZOHO.COM/en-in'), 'www.zoho.com');
  assert.equal(sanitizeDomain('invalid-host'), '');
});

test('buildCandidateLogoUrls excludes discontinued Clearbit endpoints and supports fallback chain', () => {
  const urls = buildCandidateLogoUrls('infosys.com', 'https://commons.wikimedia.org/wiki/Special:FilePath/Infosys_logo.svg');
  assert.ok(urls.length >= 4);
  assert.ok(urls.every((u) => !u.includes('clearbit.com')));
  assert.ok(urls.some((u) => u.includes('gstatic.com')));
  assert.ok(urls.some((u) => u.includes('duckduckgo.com')));
  assert.ok(urls.some((u) => u.includes('wikimedia.org')));
});

test('buildIndustryFilterClause handles core Phase 2 industry presets cleanly', () => {
  const techClause = buildIndustryFilterClause('Technology');
  assert.ok(Array.isArray(techClause.$or));

  const aiClause = buildIndustryFilterClause('Artificial Intelligence');
  assert.ok(Array.isArray(aiClause.$or));

  const otherClause = buildIndustryFilterClause('Other industries');
  assert.ok(Array.isArray(otherClause.$and));

  assert.equal(buildIndustryFilterClause('all'), null);
});
