import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReadinessEvaluation,
  evaluateAssessmentAnswer,
} from '../src/services/ai/readinessEngine.service.js';

test('computeReadinessEvaluation separates claimed vs demonstrated skills and flags low confidence', () => {
  const res = computeReadinessEvaluation({
    requiredSkills: ['React', 'Node.js', 'SQL', 'Graphs'],
    claimedSkills: ['React', 'Node.js', 'SQL'],
    assessments: [
      {
        status: 'completed',
        questions: [
          { skill: 'React', scoreEarned: 9, maxPoints: 10 },
          { skill: 'SQL', scoreEarned: 8, maxPoints: 10 },
        ],
      },
    ],
  });

  // 1 assessment & 2 questions -> low confidence
  assert.equal(res.isLowConfidence, true);
  assert.deepEqual(res.skillGaps, ['Graphs']);
  assert.deepEqual(res.unverifiedClaimedSkills, ['Node.js']);
  assert.equal(res.formula.components.requiredSkillCoverage, 75);
  assert.equal(res.formula.components.demonstratedSkillPerformance, 85);
  assert.equal(res.formula.components.assessmentConsistency, 50);
  assert.equal(res.overallScore, Math.round(75 * 0.35 + 85 * 0.45 + 50 * 0.2));
});

test('evaluateAssessmentAnswer grades MCQ and rubric short answers deterministically', () => {
  const mcq = {
    type: 'mcq',
    correctAnswer: 'O(log n)',
    explanation: 'Balanced BST height.',
    maxPoints: 10,
  };
  assert.equal(evaluateAssessmentAnswer(mcq, 'O(log n)').scoreEarned, 10);
  assert.equal(evaluateAssessmentAnswer(mcq, 'O(n)').scoreEarned, 0);

  const shortQ = {
    type: 'short',
    rubric: 'index, cache, redis, projection',
    explanation: 'Add indexes and cache.',
    maxPoints: 10,
  };
  const strong = evaluateAssessmentAnswer(
    shortQ,
    'We should add a MongoDB index on the filter key and use Redis cache with field projection.'
  );
  assert.ok(strong.scoreEarned >= 8);
});
