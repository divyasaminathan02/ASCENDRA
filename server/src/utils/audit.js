import { AuditLog } from '../models/index.js';
import { logger } from './logger.js';

export async function recordAudit({
  collegeId = null,
  actorId = null,
  actorRole = '',
  action,
  resourceType,
  resourceId = '',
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
      metadata,
      ipAddress: req?.ip || '',
      userAgent: req?.get?.('user-agent') || '',
    });
  } catch (err) {
    logger.warn({ err, action }, 'Failed to write audit log');
  }
}
