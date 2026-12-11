import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractDomain,
  findExistingCollegeMatch,
  normalizeCollegeName,
} from '../src/services/collegeSync.service.js';

test('normalizeCollegeName canonicalizes Indian university abbreviations consistently', () => {
  assert.equal(normalizeCollegeName('Indian Institute of Technology Bombay'), 'iit bombay');
  assert.equal(normalizeCollegeName('IIT Bombay (Indian Institute of Technology Bombay)'), 'iit bombay');
  assert.equal(
    normalizeCollegeName('National Institute of Technology Tiruchirappalli'),
    'nit tiruchirappalli'
  );
});

test('extractDomain parses website URLs safely without failing on malformed inputs', () => {
  assert.equal(extractDomain('https://www.iitb.ac.in/'), 'iitb.ac.in');
  assert.equal(extractDomain('http://www.dtu.ac.in'), 'dtu.ac.in');
  assert.equal(extractDomain(''), '');
});

test('findExistingCollegeMatch deduplicates candidates across OpenAlex/HipoLabs by domain, ROR, and normalized name', () => {
  const existing = {
    _id: 'c1',
    name: 'IIT Bombay (Indian Institute of Technology Bombay)',
    normalizedName: 'iit bombay',
    domain: 'iitb.ac.in',
    rorId: 'https://ror.org/02qyf5152',
    code: 'IITB',
    aliases: [],
  };

  const index = {
    bySourceId: new Map(),
    byRorId: new Map([[existing.rorId, existing]]),
    byDomain: new Map([[existing.domain, existing]]),
    byNormalizedName: new Map([['iit bombay', existing]]),
  };

  assert.equal(
    findExistingCollegeMatch(
      {
        name: 'Indian Institute of Technology Bombay',
        domain: 'iitb.ac.in',
        rorId: 'https://ror.org/02qyf5152',
        aliases: ['IITB'],
      },
      index
    )?._id,
    'c1'
  );

  assert.equal(
    findExistingCollegeMatch(
      {
        name: 'Anna University',
        domain: 'annauniv.edu',
        rorId: 'https://ror.org/example',
        aliases: [],
      },
      index
    ),
    null
  );
});
