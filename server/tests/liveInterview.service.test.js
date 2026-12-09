import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import {
  aggregateSessionCommunication,
  compareLiveSessions,
  computeLiveRubricScore,
  sanitizeVisualMetrics,
} from '../src/services/ai/liveInterview.service.js';
import { transcribeAudioBuffer } from '../src/services/ai/geminiClient.js';
import { env } from '../src/config/env.js';

test('computeLiveRubricScore scores project interview types using project-specific criteria', () => {
  const score = computeLiveRubricScore({
    interviewType: 'project',
    rubricScores: {
      architecture: 9,
      ownership: 9,
      tradeOffs: 8,
      clarity: 8,
      specificity: 8,
      relevance: 9,
      technicalAccuracy: 4,
    },
  });
  assert.equal(score, 85);
});

test('aggregateSessionCommunication calculates WPM, filler %, repeated words, and measurable pauses', () => {
  const summary = aggregateSessionCommunication([
    {
      finalAnswer:
        'Um I designed the caching layer using Redis and basically Redis reduced database load significantly.',
      durationSeconds: 30,
      pauseCount: 2,
      measurablePauseDurationSeconds: 3.4,
    },
    {
      finalAnswer:
        'Then I added database indexes on userId and verified Redis hit ratio stayed above ninety percent.',
      durationSeconds: 30,
      pauseCount: 1,
      measurablePauseDurationSeconds: 1.6,
    },
  ]);

  assert.equal(summary.totalWords, 31);
  assert.equal(summary.wordsPerMinute, 31);
  assert.equal(summary.fillerWordCount, 2);
  assert.equal(summary.fillerWordPercent, 6.5);
  assert.equal(summary.speakingDurationSeconds, 60);
  assert.equal(summary.measurablePauseDurationSeconds, 5);
  assert.equal(summary.avgPauseSeconds, 1.67);
  assert.ok(summary.repeatedWords.some((w) => w.word === 'redis' && w.count === 3));
  assert.match(summary.methodologyNote, /never accent/i);

  const soTest = aggregateSessionCommunication([
    { finalAnswer: 'So, I started profiling so that latency dropped smoothly.', durationSeconds: 20 },
  ]);
  assert.equal(soTest.fillerWordCount, 1);
});

test('transcribeAudioBuffer reports unconfigured status cleanly when GEMINI_API_KEY is absent', async () => {
  const prevKey = env.GEMINI_API_KEY;
  env.GEMINI_API_KEY = '';
  try {
    const result = await transcribeAudioBuffer({
      audioBuffer: Buffer.from('mock-audio'),
      mimeType: 'audio/webm',
      userId: 'unit-test-audio-user',
    });
    assert.equal(result.configured, false);
    assert.equal(result.transcript, '');
    assert.match(result.message, /GEMINI_API_KEY/i);
  } finally {
    env.GEMINI_API_KEY = prevKey;
  }
});

test('sanitizeVisualMetrics refuses tracking when vision consent is false and keeps neutral framing when consented', () => {
  const blocked = sanitizeVisualMetrics(
    { enabled: true, faceVisibilityPercent: 95, facingCameraPercent: 88, lightingStatus: 'good' },
    false
  );
  assert.equal(blocked.enabled, false);
  assert.equal(blocked.faceVisibilityPercent, 0);

  const allowed = sanitizeVisualMetrics(
    {
      enabled: true,
      framesAnalyzed: 40,
      faceVisibilityPercent: 92,
      inFramePercent: 89,
      facingCameraPercent: 80,
      headStabilityScore: 87,
      lightingStatus: 'good',
      smileFrequencyPercent: 25,
    },
    true
  );
  assert.equal(allowed.enabled, true);
  assert.equal(allowed.faceVisibilityPercent, 92);
  assert.match(allowed.limitationsNote, /never infer emotion, honesty, intelligence, or hiring/i);
});

test('compareLiveSessions computes separate score, communication, and visual deltas', () => {
  const result = compareLiveSessions({
    sessionA: {
      reportSummary: { overallAnswerScore: 74 },
      communicationMetrics: { wordsPerMinute: 118, fillerWordPercent: 5.5 },
      visualPresentationMetrics: { enabled: true, facingCameraPercent: 72 },
    },
    sessionB: {
      reportSummary: { overallAnswerScore: 86 },
      communicationMetrics: { wordsPerMinute: 132, fillerWordPercent: 2.1 },
      visualPresentationMetrics: { enabled: true, facingCameraPercent: 84 },
    },
  });

  assert.equal(result.deltas.overallAnswerScoreDelta, 12);
  assert.equal(result.deltas.wordsPerMinuteDelta, 14);
  assert.equal(result.deltas.fillerPercentDelta, -3.4);
  assert.equal(result.deltas.facingCameraPercentDelta, 12);
});

test('/api/live-interviews endpoints require authentication (401)', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const resList = await fetch(`http://127.0.0.1:${port}/api/live-interviews`);
    assert.equal(resList.status, 401);

    const resStart = await fetch(`http://127.0.0.1:${port}/api/live-interviews/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetRole: 'SDE' }),
    });
    assert.equal(resStart.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
