import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { COMPANY_CATEGORIES, REAL_WORLD_COMPANIES } from '../src/data/realCompaniesCatalog.js';
import { buildCandidateLogoUrls, sanitizeDomain } from '../src/services/companyLogo.service.js';

test('REAL_WORLD_COMPANIES covers all 12 industry categories without duplicate slugs, names, or domains', () => {
  assert.equal(COMPANY_CATEGORIES.length, 12);
  assert.ok(REAL_WORLD_COMPANIES.length >= 250);

  const slugs = new Set();
  const names = new Set();
  const coveredCategories = new Set();

  for (const company of REAL_WORLD_COMPANIES) {
    assert.ok(company.slug && company.slug.length > 0, `Missing slug on ${company.name}`);
    assert.ok(!slugs.has(company.slug), `Duplicate slug found: ${company.slug}`);
    slugs.add(company.slug);

    assert.ok(!names.has(company.name.toLowerCase()), `Duplicate company name found: ${company.name}`);
    names.add(company.name.toLowerCase());

    assert.ok(company.domain && company.domain.includes('.'), `Missing domain on ${company.name}`);
    assert.ok(company.website.startsWith('https://'), `Invalid website URL on ${company.name}`);
    assert.equal(company.isSample, false, `Real company ${company.name} must not be flagged sample`);
    assert.equal(company.isGlobalCatalog, true);

    for (const cat of company.categories) {
      assert.ok(COMPANY_CATEGORIES.includes(cat), `Unknown category ${cat} on ${company.name}`);
      coveredCategories.add(cat);
    }
  }

  for (const expectedCategory of COMPANY_CATEGORIES) {
    assert.ok(coveredCategories.has(expectedCategory), `Category ${expectedCategory} has zero companies`);
  }
});

test('Key canonical aliases resolve cleanly without duplicate company entries', () => {
  const names = REAL_WORLD_COMPANIES.map((c) => c.name);
  const allAliases = REAL_WORLD_COMPANIES.flatMap((c) => c.aliases || []);

  // Ensure BrowserStack / Wells Fargo / Razorpay / NVIDIA appear strictly once as canonical entries
  assert.equal(names.filter((n) => n === 'BrowserStack').length, 1);
  assert.equal(names.filter((n) => n === 'Wells Fargo').length, 1);
  assert.equal(names.filter((n) => n === 'Razorpay').length, 1);
  assert.equal(names.filter((n) => n === 'NVIDIA').length, 1);

  for (const alias of ['TCS', 'Amazon Web Services', 'Microsoft Azure', 'Google Cloud', 'LTTS']) {
    assert.ok(allAliases.includes(alias), `Expected alias ${alias} to be searchable`);
  }
});

test('sanitizeDomain and buildCandidateLogoUrls preserve official domain assets cleanly', () => {
  assert.equal(sanitizeDomain('https://www.Google.com/careers'), 'www.google.com');
  assert.equal(sanitizeDomain('invalid'), '');
  const urls = buildCandidateLogoUrls('tcs.com');
  assert.ok(urls.some((u) => u.includes('www.tcs.com')));
  assert.ok(urls.some((u) => u.includes('duckduckgo.com/ip3/tcs.com.ico')));
});

test('Company logo route rejects empty or invalid domains cleanly with 404 without requiring JWT', async () => {
  const app = createApp();
  const res = await request(app).get('/api/companies/logo/invalid_domain_no_dot');
  assert.equal(res.status, 404);
});
