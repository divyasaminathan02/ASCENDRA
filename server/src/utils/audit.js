import { AuditLog } from '../models/index.js';
import { logger } from './logger.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'refreshtokens',
  'secret',
  'apikey',
  'jwt',
]);

export function sanitizeAuditMetadata(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => sanitizeAuditMetadata(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) continue;
      clean[k] = sanitizeAuditMetadata(v, depth + 1);
    }
    return clean;
  }
  return value;
}

export async function recordAudit({
  collegeId = null,
  actorId = null,
  actorRole = '',
  action,
  resourceType,
  resourceId = '',
  outcome = 'success',
  metadata = {},
  req = null,
}) {
  try {
    await AuditLog.create({
      collegeId,
      actorId,
      actorRole,
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : '',
      outcome,
      metadata: sanitizeAuditMetadata(metadata || {}),
      ipAddress: req?.ip || '',
      userAgent: req?.get?.('user-agent') || '',
    });
  } catch (err) {
    logger.warn({ err, action }, 'Failed to write audit log');
  }
}
