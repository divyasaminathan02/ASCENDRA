import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDsaSummary,
  computeStudyPlanProgress,
  matchRecommendedCompanies,
} from '../src/services/planner.service.js';

test('computeStudyPlanProgress computes task completion percentage', () => {
  assert.equal(computeStudyPlanProgress([]), 0);
  assert.equal(
    computeStudyPlanProgress([{ status: 'done' }, { status: 'todo' }, { status: 'done' }]),
    67
  );
});

test('computeDsaSummary detects weak topics from low completion', () => {
  const questions = [
    { _id: 'q1', title: 'Two Sum', dsaTopic: 'arrays', difficulty: 'easy', tags: [] },
    { _id: 'q2', title: 'Max Subarray', dsaTopic: 'arrays', difficulty: 'medium', tags: [] },
    { _id: 'q3', title: 'BFS Grid', dsaTopic: 'graphs', difficulty: 'medium', tags: [] },
  ];
  const userProgress = [
    { questionId: 'q1', topic: 'arrays', status: 'done' },
    { questionId: 'q2', topic: 'arrays', status: 'done' },
  ];

  const summary = computeDsaSummary({ questions, userProgress, assessments: [] });
  assert.equal(summary.totalQuestions, 3);
  assert.equal(summary.completedQuestions, 2);
  assert.equal(summary.overallMasteryPercent, 67);
  assert.ok(summary.weakTopics.some((t) => t.key === 'graphs'));
  assert.ok(!summary.weakTopics.some((t) => t.key === 'arrays'));
});

test('matchRecommendedCompanies ranks companies by student skill overlap', () => {
  const companies = [
    { _id: 'c1', name: 'Alpha', averagePackageLpa: 12, requiredSkills: ['React', 'Node.js', 'SQL'] },
    { _id: 'c2', name: 'Beta', averagePackageLpa: 20, requiredSkills: ['Rust', 'Kubernetes'] },
  ];

  const ranked = matchRecommendedCompanies({
    companies,
    userSkills: ['react', 'sql'],
  });
  assert.equal(ranked[0].name, 'Alpha');
  assert.equal(ranked[0].matchPercent, 67);
  assert.deepEqual(ranked[0].missingSkills, ['Node.js']);
});
