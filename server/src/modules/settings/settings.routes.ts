import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { getClinicSettings, upsertSettingTx } from './settings.service.js';

const updateSettingsSchema = z.object({
  clinicName: z.string().trim().min(2).max(120).optional(),
  clinicTimezone: z
    .string()
    .trim()
    .refine(
      (tz) => {
        try {
          new Intl.DateTimeFormat('en-CA', { timeZone: tz });
          return true;
        } catch {
          return false;
        }
      },
      { message: 'Invalid IANA timezone identifier' },
    )
    .optional(),
  maxAdvanceBookingDays: z.number().int().min(1).max(365).optional(),
  defaultConsultationNotice: z.string().trim().max(400).optional(),
});

export const settingsRouter = Router();

// Public-to-authenticated clinic metadata so booking/dashboards know timezone & advance window
settingsRouter.get('/', authenticate, async (_req, res, next) => {
  try {
    const settings = await getClinicSettings();
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

settingsRouter.put(
  '/',
  authenticate,
  authorize('admin'),
  validateBody(updateSettingsSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof updateSettingsSchema>;
      const actorId = req.user!.id;

      const updated = await db.transaction(async (tx) => {
        const changedKeys: string[] = [];
        if (body.clinicName !== undefined) {
          await upsertSettingTx(
            tx,
            'CLINIC_NAME',
            body.clinicName,
            'Display name shown in the shell sidebar and receipts.',
            actorId,
          );
          changedKeys.push('CLINIC_NAME');
        }
        if (body.clinicTimezone !== undefined) {
          await upsertSettingTx(
            tx,
            'CLINIC_TIMEZONE',
            body.clinicTimezone,
            'Authoritative IANA timezone for slot calculation and booking windows.',
            actorId,
          );
          changedKeys.push('CLINIC_TIMEZONE');
        }
        if (body.maxAdvanceBookingDays !== undefined) {
          await upsertSettingTx(
            tx,
            'MAX_ADVANCE_BOOKING_DAYS',
            String(body.maxAdvanceBookingDays),
            'Maximum number of days in advance an appointment token can be booked.',
            actorId,
          );
          changedKeys.push('MAX_ADVANCE_BOOKING_DAYS');
        }
        if (body.defaultConsultationNotice !== undefined) {
          await upsertSettingTx(
            tx,
            'DEFAULT_CONSULTATION_NOTICE',
            body.defaultConsultationNotice,
            'Notice displayed on booking confirmations and patient portal.',
            actorId,
          );
          changedKeys.push('DEFAULT_CONSULTATION_NOTICE');
        }

        if (changedKeys.length > 0) {
          await recordAudit(tx, {
            action: 'SETTINGS_UPDATED',
            actorUserId: actorId,
            entityType: 'system_settings',
            entityId: 'CLINIC_CONFIG',
            summary: `Updated clinic settings: ${changedKeys.join(', ')}`,
            metadata: {
              changedKeys,
              ...(body.maxAdvanceBookingDays !== undefined
                ? { maxAdvanceBookingDays: body.maxAdvanceBookingDays }
                : {}),
              ...(body.clinicTimezone !== undefined
                ? { clinicTimezone: body.clinicTimezone }
                : {}),
            },
          });
        }

        return getClinicSettings(tx);
      });

      res.json(updated);
    } catch (err) {
      next(err);
    }
  },
);
