import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { requireRole } from '../src/middleware/auth.js';
import { checkAiRateLimit, resetAiRateLimits } from '../src/services/ai/geminiClient.js';

test('requireRole enforces RBAC on admin AI knowledge-base routes', () => {
  const guard = requireRole('admin', 'superadmin');
  let capturedErr = null;
  guard({ user: { role: 'student' } }, {}, (err) => {
    capturedErr = err;
  });
  assert.equal(capturedErr.statusCode, 403);
  assert.equal(capturedErr.code, 'FORBIDDEN');

  let adminErr = 'unset';
  guard({ user: { role: 'admin' } }, {}, (err) => {
    adminErr = err;
  });
  assert.equal(adminErr, undefined);
});

test('checkAiRateLimit blocks requests exceeding per-user quota', () => {
  resetAiRateLimits();
  checkAiRateLimit('user-1', 2);
  checkAiRateLimit('user-1', 2);
  assert.throws(() => checkAiRateLimit('user-1', 2), { code: 'AI_RATE_LIMITED' });
  resetAiRateLimits();
});

test('unauthenticated requests to /api/ai endpoints return 401 UNAUTHORIZED', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/api/ai/resumes`);
    const json = await res.json();
    assert.equal(res.status, 401);
    assert.equal(json.success, false);
    assert.equal(json.error.code, 'UNAUTHORIZED');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
