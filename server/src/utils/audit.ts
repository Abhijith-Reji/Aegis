import type { DbOrTx } from '../db/index.js';
import { auditLogs } from '../db/schema.js';
import { redactSensitive } from '../config/logger.js';

export type AuditAction =
  | 'LOGIN'
  | 'REGISTER'
  | 'APPOINTMENT_BOOKED'
  | 'APPOINTMENT_CANCELLED'
  | 'APPOINTMENT_STATUS_CHANGED'
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_STATUS_CHANGED'
  | 'DOCTOR_CREATED'
  | 'DOCTOR_UPDATED'
  | 'SCHEDULE_UPDATED'
  | 'HOLIDAY_CREATED'
  | 'HOLIDAY_DELETED'
  | 'PATIENT_CREATED'
  | 'PATIENT_UPDATED'
  | 'SETTINGS_UPDATED';

/**
 * Records a sanitized audit log entry inside the caller's DB transaction.
 * Never persists passwords, tokens, or raw PII fields.
 */
export async function recordAudit(
  tx: DbOrTx,
  entry: {
    action: AuditAction;
    actorUserId: string | null;
    entityType: string;
    entityId?: string | null;
    summary: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  const sanitized = (redactSensitive(entry.metadata ?? {}) ?? {}) as Record<string, unknown>;
  await tx.insert(auditLogs).values({
    action: entry.action,
    actorUserId: entry.actorUserId,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    summary: entry.summary,
    metadata: sanitized,
  });
}
