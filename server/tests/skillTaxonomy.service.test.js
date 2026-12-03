import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractSkillsDeterministic,
  normalizeSkillList,
  normalizeSkillName,
} from '../src/services/ai/skillTaxonomy.service.js';

test('normalizeSkillName resolves aliases and prevents duplicates', () => {
  assert.equal(normalizeSkillName('reactjs'), 'React');
  assert.equal(normalizeSkillName('postgres'), 'PostgreSQL');
  assert.equal(normalizeSkillName('dp'), 'Dynamic Programming');
  assert.deepEqual(normalizeSkillList(['js', 'JavaScript', 'node', 'Node.js']), [
    'JavaScript',
    'Node.js',
  ]);
});

test('extractSkillsDeterministic preserves text evidence and avoids false positives', () => {
  const sampleText =
    'Built a full-stack portal using ReactJS, Express, and Postgres. Practiced Dynamic Programming and Trees.';
  const extracted = extractSkillsDeterministic(sampleText);
  const names = extracted.map((s) => s.canonical);

  assert.ok(names.includes('React'));
  assert.ok(names.includes('Express'));
  assert.ok(names.includes('PostgreSQL'));
  assert.ok(names.includes('Dynamic Programming'));
  assert.ok(names.includes('Trees'));
  assert.ok(!names.includes('C'));

  const reactEntry = extracted.find((s) => s.canonical === 'React');
  assert.ok(reactEntry.evidence.toLowerCase().includes('reactjs'));
  assert.equal(reactEntry.method, 'deterministic');
});
