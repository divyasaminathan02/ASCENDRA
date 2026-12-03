import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeApplicationFunnel,
  normalizeApplicationStage,
  serializeApplicationsToCsv,
} from '../src/services/applications.service.js';

test('normalizeApplicationStage maps legacy statuses into Kanban stages', () => {
  assert.equal(normalizeApplicationStage('saved'), 'applied');
  assert.equal(normalizeApplicationStage('shortlisted'), 'assessment');
  assert.equal(normalizeApplicationStage('interviewing'), 'technical');
  assert.equal(normalizeApplicationStage('offered'), 'selected');
  assert.equal(normalizeApplicationStage('withdrawn'), 'rejected');
  assert.equal(normalizeApplicationStage('hr'), 'hr');
});

test('computeApplicationFunnel calculates counts and conversion rate', () => {
  const sampleApps = [
    { status: 'applied' },
    { status: 'assessment' },
    { status: 'technical' },
    { status: 'hr' },
    { status: 'selected' },
    { status: 'rejected' },
  ];

  const funnel = computeApplicationFunnel(sampleApps);
  assert.equal(funnel.total, 6);
  assert.equal(funnel.interviews, 2);
  assert.equal(funnel.offers, 1);
  assert.equal(funnel.rejections, 1);
  assert.equal(funnel.conversionRate, 17);
  assert.equal(funnel.stages.length, 6);
});

test('serializeApplicationsToCsv escapes commas and quotes safely', () => {
  const csv = serializeApplicationsToCsv([
    {
      companyName: 'Nimbus, Inc.',
      role: 'SDE "Core"',
      status: 'technical',
      currentRound: 'Round 2',
      packageLpa: 18,
      notes: 'Focus on graphs',
      isSample: true,
    },
  ]);

  assert.match(csv, /^Company,Role,Stage/);
  assert.match(csv, /"Nimbus, Inc\."/);
  assert.match(csv, /"SDE ""Core"""/);
  assert.match(csv, /,SAMPLE$/m);
});
