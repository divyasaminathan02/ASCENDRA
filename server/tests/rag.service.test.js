import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkText,
  hashContent,
  scoreKeywordOverlap,
} from '../src/services/ai/rag.service.js';
import {
  computeDeterministicEmbedding,
  cosineSimilarity,
} from '../src/services/ai/geminiClient.js';

test('chunkText splits long documents with overlap and hashContent detects duplicates', () => {
  const longText = 'word '.repeat(350);
  const chunks = chunkText(longText, 500, 80);
  assert.ok(chunks.length >= 3);
  assert.equal(hashContent('abc'), hashContent('abc'));
  assert.notEqual(hashContent('abc'), hashContent('abcd'));
});

test('deterministic embeddings & keyword overlap rank matching context higher', () => {
  const docA = {
    sourceTitle: 'Nimbus Cloud Labs Interview',
    companyName: 'Nimbus Cloud Labs',
    role: 'Software Engineer',
    topic: 'Graphs',
    content: 'Online assessment covers graph BFS, shortest path, and Redis caching.',
  };
  const docB = {
    sourceTitle: 'Retail Accounting',
    companyName: 'Ledger Co',
    role: 'Accountant',
    topic: 'Taxation',
    content: 'Balance sheet reconciliation and audit compliance.',
  };

  assert.ok(scoreKeywordOverlap('Nimbus graph Redis', docA) > scoreKeywordOverlap('Nimbus graph Redis', docB));

  const qVec = computeDeterministicEmbedding('Nimbus graph Redis caching');
  const aVec = computeDeterministicEmbedding(docA.content);
  const bVec = computeDeterministicEmbedding(docB.content);
  assert.ok(cosineSimilarity(qVec, aVec) > cosineSimilarity(qVec, bVec));
});
