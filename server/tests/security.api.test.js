import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import {
  getRefreshCookieOptions,
  signAccessToken,
  verifyAccessToken,
} from '../src/utils/tokens.js';

const app = createApp();

test('GET /api/health reports status without exposing sensitive secrets or URIs', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.name, 'ASCENDRA API');
  assert.equal(res.body.data.tagline, 'Rise ready.');
  assert.ok(['connected', 'connecting', 'disconnected', 'disconnecting'].includes(res.body.data.database));

  const serialized = JSON.stringify(res.body);
  assert.equal(/mongodb/i.test(serialized), false);
  assert.equal(/secret/i.test(serialized), false);
  assert.equal(/AIza/i.test(serialized), false);
});

test('signAccessToken normalizes populated collegeId objects into clean 24-char ObjectId strings', () => {
  const collegeObjId = new mongoose.Types.ObjectId();
  const userObjId = new mongoose.Types.ObjectId();
  const populatedUser = {
    _id: userObjId,
    role: 'student',
    collegeId: {
      _id: collegeObjId,
      name: 'SAMPLE Horizon Institute',
      code: 'SAMPLE-HIT',
    },
  };

  const token = signAccessToken(populatedUser);
  const decoded = verifyAccessToken(token);
  assert.equal(decoded.sub, userObjId.toString());
  assert.equal(decoded.collegeId, collegeObjId.toString());
  assert.equal(decoded.collegeId.length, 24);
});

test('Helmet security headers and CORS allow-list enforce protections', async () => {
  const resAllowed = await request(app)
    .get('/api/health')
    .set('Origin', 'http://localhost:5173');
  assert.equal(resAllowed.headers['x-content-type-options'], 'nosniff');
  assert.equal(resAllowed.headers['x-frame-options'], 'SAMEORIGIN');
  assert.equal(resAllowed.headers['access-control-allow-origin'], 'http://localhost:5173');

  const resBlocked = await request(app)
    .get('/api/health')
    .set('Origin', 'https://untrusted-evil-origin.example');
  assert.equal(resBlocked.status, 403);
});

test('Invalid, malformed, and missing JWT tokens are rejected with 401 across protected APIs', async () => {
  const endpoints = [
    '/api/profile',
    '/api/companies',
    '/api/applications',
    '/api/planner/plans',
    '/api/ai/resumes',
    '/api/live-interviews',
  ];

  for (const path of endpoints) {
    const missing = await request(app).get(path);
    assert.equal(missing.status, 401, `Expected 401 for unauthenticated ${path}`);

    const tampered = await request(app)
      .get(path)
      .set('Authorization', 'Bearer invalid.jwt.token');
    assert.equal(tampered.status, 401, `Expected 401 for invalid JWT on ${path}`);
  }
});

test('Refresh cookie configuration enforces httpOnly and supports cross-site security', () => {
  const opts = getRefreshCookieOptions();
  assert.equal(opts.httpOnly, true);
  assert.equal(opts.path, '/api/auth');
  assert.ok(['lax', 'none'].includes(opts.sameSite));
});
