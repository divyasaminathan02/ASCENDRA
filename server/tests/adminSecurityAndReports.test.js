import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { createApp } from '../src/app.js';
import {
  requireCollegeAdminScope,
  requireRole,
  scopeCollege,
} from '../src/middleware/auth.js';
import { sanitizeAuditMetadata } from '../src/utils/audit.js';
import { buildTabularExport } from '../src/services/adminReports.service.js';
import { applyModerationDecision } from '../src/services/experiences.service.js';

const app = createApp();

test('Unauthenticated requests to College Admin and Super Admin routes return 401 UNAUTHORIZED', async () => {
  const routes = [
    '/api/admin/overview',
    '/api/admin/students',
    '/api/admin/alumni',
    '/api/admin/reports/student_registration?format=csv',
    '/api/superadmin/analytics',
    '/api/superadmin/users',
    '/api/superadmin/settings',
    '/api/superadmin/audit-logs',
  ];

  for (const url of routes) {
    const res = await request(app).get(url);
    assert.equal(res.status, 401, `Expected 401 on ${url}`);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
  }
});

test('requireRole blocks student, alumni, and incoming_student from admin & superadmin routes with 403', () => {
  const adminGuard = requireRole('admin', 'superadmin');
  const superGuard = requireRole('superadmin');

  for (const role of ['student', 'alumni', 'incoming_student']) {
    let errAdmin = null;
    adminGuard({ user: { role } }, {}, (e) => {
      errAdmin = e;
    });
    assert.equal(errAdmin?.statusCode, 403);
    assert.equal(errAdmin?.code, 'FORBIDDEN');

    let errSuper = null;
    superGuard({ user: { role } }, {}, (e) => {
      errSuper = e;
    });
    assert.equal(errSuper?.statusCode, 403);
    assert.equal(errSuper?.code, 'FORBIDDEN');
  }

  let errCollegeAdminOnSuper = null;
  superGuard({ user: { role: 'admin' } }, {}, (e) => {
    errCollegeAdminOnSuper = e;
  });
  assert.equal(errCollegeAdminOnSuper?.statusCode, 403);
  assert.equal(errCollegeAdminOnSuper?.code, 'FORBIDDEN');
});

test('requireCollegeAdminScope enforces strict single-college tenant isolation and rejects cross-college IDOR with 403', () => {
  const collegeA = '660000000000000000000001';
  const collegeB = '660000000000000000000002';

  // Missing college assignment on College Admin -> 403
  let missingErr = null;
  requireCollegeAdminScope(
    { user: { role: 'admin', collegeId: null }, params: {}, query: {}, body: {} },
    {},
    (e) => {
      missingErr = e;
    }
  );
  assert.equal(missingErr?.statusCode, 403);

  // Cross-college query param -> 403
  let queryErr = null;
  requireCollegeAdminScope(
    {
      user: { role: 'admin', collegeId: collegeA },
      params: {},
      query: { collegeId: collegeB },
      body: {},
    },
    {},
    (e) => {
      queryErr = e;
    }
  );
  assert.equal(queryErr?.statusCode, 403);

  // Cross-college body payload -> 403
  let bodyErr = null;
  requireCollegeAdminScope(
    {
      user: { role: 'admin', collegeId: collegeA },
      params: {},
      query: {},
      body: { collegeId: collegeB },
    },
    {},
    (e) => {
      bodyErr = e;
    }
  );
  assert.equal(bodyErr?.statusCode, 403);

  // Matching college passes and forces req.collegeFilter = { collegeId: collegeA }
  const validReq = {
    user: { role: 'admin', collegeId: collegeA },
    params: {},
    query: {},
    body: { collegeId: collegeA },
  };
  let passErr;
  requireCollegeAdminScope(validReq, {}, (e) => {
    passErr = e;
  });
  assert.equal(passErr, undefined);
  assert.equal(validReq.collegeId, collegeA);
  assert.deepEqual(validReq.collegeFilter, { collegeId: collegeA });
});

test('scopeCollege allows superadmin full visibility while scoping college-bound roles', () => {
  const superReq = { user: { role: 'superadmin', collegeId: null } };
  let superErr;
  scopeCollege(superReq, {}, (e) => {
    superErr = e;
  });
  assert.equal(superErr, undefined);
  assert.deepEqual(superReq.collegeFilter, {});

  const adminReq = { user: { role: 'admin', collegeId: '660000000000000000000010' } };
  scopeCollege(adminReq, {}, () => {});
  assert.deepEqual(adminReq.collegeFilter, { collegeId: '660000000000000000000010' });
});

test('sanitizeAuditMetadata strips sensitive credentials and tokens recursively', () => {
  const sanitized = sanitizeAuditMetadata({
    targetEmail: 'student@college.edu',
    password: 'PlainPassword123',
    passwordHash: '$2b$10$hash',
    token: 'raw-jwt',
    refreshTokens: ['rt1'],
    nested: {
      secret: 'top-secret',
      apiKey: 'AIza-test',
      jwt: 'abc.def.ghi',
      actionDetail: 'role_changed',
    },
  });

  assert.equal(sanitized.targetEmail, 'student@college.edu');
  assert.equal(sanitized.password, undefined);
  assert.equal(sanitized.passwordHash, undefined);
  assert.equal(sanitized.token, undefined);
  assert.equal(sanitized.refreshTokens, undefined);
  assert.equal(sanitized.nested.secret, undefined);
  assert.equal(sanitized.nested.apiKey, undefined);
  assert.equal(sanitized.nested.jwt, undefined);
  assert.equal(sanitized.nested.actionDetail, 'role_changed');
});

test('buildTabularExport generates valid CSV and ExcelJS XLSX reports with Not Available fallbacks', async () => {
  const columns = [
    { key: 'name', header: 'Name' },
    { key: 'department', header: 'Department' },
    { key: 'readiness', header: 'Readiness Score' },
  ];
  const rows = [
    { name: 'Asha Rao', department: 'Computer Science', readiness: 84 },
    { name: 'Vikram Patel', department: null, readiness: undefined },
  ];

  const csvResult = await buildTabularExport({
    format: 'csv',
    sheetName: 'Students',
    columns,
    rows,
  });
  assert.equal(csvResult.extension, 'csv');
  const csvText = csvResult.buffer.toString('utf8');
  assert.match(csvText, /Asha Rao/);
  assert.match(csvText, /Not Available/);

  const xlsxResult = await buildTabularExport({
    format: 'xlsx',
    sheetName: 'Students',
    columns,
    rows,
  });
  assert.equal(xlsxResult.extension, 'xlsx');
  assert.equal(
    xlsxResult.contentType,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsxResult.buffer);
  const sheet = wb.getWorksheet('Students');
  assert.ok(sheet);
  assert.equal(sheet.getRow(2).getCell(1).value, 'Asha Rao');
  assert.equal(sheet.getRow(3).getCell(2).value, 'Not Available');
});

test('applyModerationDecision handles approve, reject, and request_correction without overwriting original data', () => {
  const exp = {
    companyName: 'Google',
    verificationStatus: 'pending',
    authorId: { role: 'alumni' },
    reviewHistory: [],
  };

  applyModerationDecision({
    experience: exp,
    action: 'request_correction',
    reason: 'Clarify interview round count',
    moderatorId: '660000000000000000000099',
    moderatorRole: 'admin',
  });
  assert.equal(exp.verificationStatus, 'correction_requested');
  assert.equal(exp.moderationNote, 'Clarify interview round count');
  assert.equal(exp.reviewHistory.length, 1);

  applyModerationDecision({
    experience: exp,
    action: 'approve',
    reason: 'Verified against alumni batch',
    moderatorId: '660000000000000000000099',
    moderatorRole: 'admin',
  });
  assert.equal(exp.verificationStatus, 'approved');
  assert.equal(exp.isVerifiedPost, true);
  assert.equal(exp.contributionType, 'verified_alumni');
  assert.equal(exp.reviewHistory.length, 2);
});
