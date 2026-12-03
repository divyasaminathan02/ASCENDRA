import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTurnScoreFromRubric } from '../src/services/ai/interviewEngine.service.js';
import { analyzeSpeakingIndicators } from '../src/services/ai/englishAssessment.service.js';

test('computeTurnScoreFromRubric uses category-specific rubric dimensions', () => {
  const techScore = computeTurnScoreFromRubric({
    category: 'technical',
    rubricScores: {
      technicalCorrectness: 8,
      depth: 7,
      relevance: 9,
      clarity: 8,
      communication: 8,
      problemSolving: 8,
      specificity: 2,
      structure: 2,
    },
  });
  assert.equal(techScore, 80);

  const hrScore = computeTurnScoreFromRubric({
    category: 'hr',
    rubricScores: {
      technicalCorrectness: 0,
      depth: 0,
      relevance: 9,
      clarity: 8,
      communication: 8,
      problemSolving: 0,
      specificity: 8,
      structure: 7,
    },
  });
  assert.equal(hrScore, 80);
});

test('analyzeSpeakingIndicators computes WPM, filler words, and vocabulary variety', () => {
  const result = analyzeSpeakingIndicators({
    transcript:
      'Hello I built an API gateway using Node and Redis to reduce response latency and um basically improved throughput.',
    durationSeconds: 10,
    pauseCount: 2,
    inputMode: 'typed',
  });
  assert.equal(result.fillerWordsCount, 2);
  assert.ok(result.wordsPerMinute > 0);
  assert.ok(result.vocabularyVariety > 0);
});
